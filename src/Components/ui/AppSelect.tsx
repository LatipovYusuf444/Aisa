import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { variantniKorsatish } from "@/lib/variantniKorsatish";
import { Check, ChevronDown } from "lucide-react";
import { harfBilanTopish, klaviaturaYonalishi } from "@/lib/royxatKlaviaturasi";
import { chegaralanganRoyxatStili } from "@/lib/chegaralanganRoyxat";

type OptionProps = {
  value?: string | number;
  disabled?: boolean;
  children?: ReactNode;
};

type AppSelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "multiple" | "size"> & {
  children?: ReactNode;
  dropdownMinWidth?: number;
  dropdownBoundaryRef?: RefObject<HTMLElement | null>;
};

type SelectOption = {
  value: string;
  label: ReactNode;
  disabled: boolean;
};

function optionText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  return Children.toArray(node).map(optionText).join("");
}

function optionsFromChildren(children: ReactNode): SelectOption[] {
  const result: SelectOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === "option") {
      const props = (child as ReactElement<OptionProps>).props;
      result.push({
        value: String(props.value ?? optionText(props.children)),
        label: props.children,
        disabled: Boolean(props.disabled),
      });
      return;
    }
    if (child.type === "optgroup") {
      const props = child.props as { children?: ReactNode };
      result.push(...optionsFromChildren(props.children));
    }
  });
  return result;
}

export default function AppSelect({
  children,
  value,
  defaultValue,
  onChange,
  className = "",
  disabled,
  required,
  name,
  id,
  "aria-label": ariaLabel,
  dropdownMinWidth = 220,
  dropdownBoundaryRef,
  ...rest
}: AppSelectProps) {
  const options = optionsFromChildren(children);
  const controlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(String(defaultValue ?? options[0]?.value ?? ""));
  const currentValue = controlled ? String(value ?? "") : internalValue;
  const selected = options.find((option) => option.value === currentValue);
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({ position: "fixed", top: 0, left: 0, visibility: "hidden" });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // Klaviatura: belgilangan variant (ochiq ro'yxatda ↑/↓ bilan yuriladi) va harf terib tez o'tish buferi.
  const [faol, setFaol] = useState(-1);
  const harflar = useRef({ matn: "", vaqt: 0 });
  const royxatId = useId();

  const positionMenu = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const gap = 6;
    const padding = 10;
    const width = Math.min(Math.max(rect.width, dropdownMinWidth), window.innerWidth - padding * 2);
    const desiredHeight = Math.min(256, options.length * 40 + 10);
    const boundary = dropdownBoundaryRef?.current;
    if (boundary) {
      setMenuStyle({ ...chegaralanganRoyxatStili(rect, boundary, width, desiredHeight, 256), zIndex: 100000 });
      return;
    }
    const below = (window.visualViewport?.height ?? window.innerHeight) - rect.bottom - gap - padding;
    const above = rect.top - gap - padding;
    const opensUp = below < Math.min(desiredHeight, 150) && above > below;
    const maxHeight = Math.max(80, Math.min(desiredHeight, opensUp ? above : below));
    setMenuStyle({
      position: "fixed",
      zIndex: 100000,
      left: Math.min(Math.max(padding, rect.left), window.innerWidth - width - padding),
      top: opensUp ? Math.max(padding, rect.top - gap - maxHeight) : rect.bottom + gap,
      width,
      maxHeight,
    });
  }, [dropdownBoundaryRef, dropdownMinWidth, options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    positionMenu();
    window.addEventListener("resize", positionMenu);
    window.addEventListener("scroll", positionMenu, true);
    const boundary = dropdownBoundaryRef?.current;
    const observer = boundary && typeof ResizeObserver !== "undefined" ? new ResizeObserver(positionMenu) : null;
    if (boundary) observer?.observe(boundary);
    const viewport = boundary ? window.visualViewport : null;
    viewport?.addEventListener("resize", positionMenu);
    viewport?.addEventListener("scroll", positionMenu);
    return () => {
      window.removeEventListener("resize", positionMenu);
      window.removeEventListener("scroll", positionMenu, true);
      observer?.disconnect();
      viewport?.removeEventListener("resize", positionMenu);
      viewport?.removeEventListener("scroll", positionMenu);
    };
  }, [dropdownBoundaryRef, open, positionMenu]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
        setFaol(-1);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  function choose(nextValue: string) {
    if (!controlled) setInternalValue(nextValue);
    if (onChange) {
      onChange({ target: { value: nextValue, name }, currentTarget: { value: nextValue, name } } as ChangeEvent<HTMLSelectElement>);
    }
    setOpen(false);
    setFaol(-1);
  }

  // Tanlash mumkin bo'lgan (disabled emas) variantlar indekslari — klaviatura faqat shular orasida yuradi.
  const yoqilganlar = options.flatMap((option, index) => (option.disabled ? [] : [index]));

  function ochish() {
    const tanlangan = options.findIndex((option) => option.value === currentValue && !option.disabled);
    setFaol(tanlangan >= 0 ? tanlangan : yoqilganlar[0] ?? -1);
    setOpen(true);
    requestAnimationFrame(positionMenu);
  }

  function yopish() {
    setOpen(false);
    setFaol(-1);
  }

  // Savdodagi mijoz tanlovidek: ↓/↑/Enter/Bo'shliq — ochadi; ochiqda ↑/↓, Home/End, PageUp/PageDown — yurish (o'chirilganlar tashlanadi),
  // Enter/Bo'shliq — tanlash, Esc — yopish (oyna yopilib ketmaydi), Tab — yopib keyingi maydonga; harf terilsa — shu harfdan boshlangan variant.
  function klaviatura(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled || event.nativeEvent.isComposing) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        ochish();
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      yopish();
      return;
    }
    if (event.key === "Tab") {
      yopish();
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const option = options[faol];
      if (option && !option.disabled) choose(option.value);
      return;
    }
    const joy = yoqilganlar.indexOf(faol);
    const keyingi = klaviaturaYonalishi(event.key, joy, yoqilganlar.length);
    if (keyingi !== null) {
      event.preventDefault();
      setFaol(yoqilganlar[keyingi]);
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const hozir = Date.now();
      harflar.current = { matn: (hozir - harflar.current.vaqt > 700 ? "" : harflar.current.matn) + event.key, vaqt: hozir };
      const topilgan = harfBilanTopish(options.map((option) => (option.disabled ? "" : optionText(option.label))), harflar.current.matn, faol);
      if (topilgan >= 0) setFaol(topilgan);
    }
  }

  // Belgilangan variant ro'yxatda ko'rinib tursin.
  useEffect(() => {
    if (!open || faol < 0) return;
    variantniKorsatish(menuRef.current, menuRef.current?.querySelector<HTMLElement>(`[data-app-select-indeks="${faol}"]`));
  }, [open, faol]);

  return (
    <div
      // O'ramga berilgan px/py (masalan, `.input` dagi px-4) tugmaga ikkinchi marta qo'shilib, tugmani torayib-chekinib qolishiga olib kelardi:
      // o'ram chekinmaydi, tugmaning o'z chekinishi bor (chaqiruvchi `[&>button]:px-*` bilan o'zgartira oladi).
      className={`relative ${className} !border-transparent !bg-transparent !p-0 !shadow-none !ring-0`}
      data-app-select="true"
    >
      <select
        {...rest}
        id={id}
        name={name}
        value={currentValue}
        required={required}
        disabled={disabled}
        onChange={onChange}
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute h-px w-px opacity-0"
      >
        {children}
      </select>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? royxatId : undefined}
        aria-activedescendant={open && faol >= 0 ? `${royxatId}-${faol}` : undefined}
        onKeyDown={klaviatura}
        onClick={() => (open ? yopish() : ochish())}
        className="flex h-full min-h-[inherit] w-full items-center justify-between gap-2 rounded-[inherit] border border-slate-200 bg-white px-4 py-0 text-left font-inherit text-inherit outline-none transition hover:border-orange-300 focus:border-orange-400 focus:ring-2 focus:ring-orange-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-50"
      >
        <span className={`min-w-0 truncate ${selected ? "" : "text-slate-400"}`}>
          {selected?.label ?? "Tanlang"}
        </span>
        <ChevronDown size={16} className={`shrink-0 text-slate-400 transition ${open ? "rotate-180 text-orange-500" : ""}`} />
      </button>
      {open && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          id={royxatId}
          role="listbox"
          style={menuStyle}
          className="overflow-y-auto rounded-2xl border border-orange-100 bg-white p-1.5 shadow-[0_18px_50px_rgba(15,23,42,.18)]"
        >
          {options.map((option, index) => {
            const active = option.value === currentValue;
            const belgilangan = index === faol;
            return (
              <button
                key={`${option.value}-${index}`}
                id={`${royxatId}-${index}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={active}
                disabled={option.disabled}
                data-app-select-indeks={index}
                data-faol={belgilangan || undefined}
                // Sichqoncha bilan tanlaganda fokus tugmada qoladi (keyin Tab bilan keyingi maydonga o'tish mumkin).
                onMouseDown={(event) => event.preventDefault()}
                onPointerMove={(event) => {
                  // Faqat sichqoncha: iPad/planshetda bosish paytida mazmun o'zgarsa Safari "click"ni yubormaydi.
                  if (event.pointerType !== "mouse") return;
                  if (!belgilangan && !option.disabled) setFaol(index);
                }}
                onClick={() => {
                  choose(option.value);
                  buttonRef.current?.focus();
                }}
                className={`flex min-h-9 w-full items-start justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
                  active ? "bg-orange-500 text-white" : belgilangan ? "bg-orange-50 text-orange-600" : "text-slate-700 hover:bg-orange-50 hover:text-orange-600"
                } ${belgilangan ? "ring-2 ring-inset ring-orange-200" : ""} disabled:cursor-not-allowed disabled:opacity-40`}
              >
                <span className="min-w-0 flex-1 whitespace-normal break-words">{option.label}</span>
                {active && <Check size={15} className="mt-0.5 shrink-0" />}
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </div>
  );
}

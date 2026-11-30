export const calls = [];
export const responses = [];

export default {
  async get(url, config) {
    calls.push({ url, config });
    const response = responses.shift();
    if (response instanceof Response) {
      return { data: await response.blob(), headers: Object.fromEntries(response.headers) };
    }
    return { data: response ?? {}, headers: {} };
  },
};

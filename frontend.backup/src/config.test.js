describe("API configuration", () => {
  const originalEnv = process.env.REACT_APP_API_URL;

  afterEach(() => {
    process.env.REACT_APP_API_URL = originalEnv;
    jest.resetModules();
  });

  const loadConfig = () => {
    jest.resetModules();
    return require("./config");
  };

  it("uses REACT_APP_API_URL when set", () => {
    process.env.REACT_APP_API_URL = "http://localhost:5000/api/v1";
    const mod = loadConfig();
    expect(mod.API_URL).toBe("http://localhost:5000/api/v1");
  });

  it("uses production URL when REACT_APP_API_URL points to production", () => {
    process.env.REACT_APP_API_URL =
      "https://astrologicalsolutions.astrologicalsolutions.in/api/v1";
    const mod = loadConfig();
    expect(mod.API_URL).toBe(
      "https://astrologicalsolutions.astrologicalsolutions.in/api/v1"
    );
  });

  it("falls back to localhost when env unset", () => {
    delete process.env.REACT_APP_API_URL;
    const mod = loadConfig();
    expect(mod.API_URL).toBe("http://localhost:5000/api/v1");
  });

  it("strips trailing slash from env URL", () => {
    process.env.REACT_APP_API_URL = "http://localhost:5000/api/v1/";
    const mod = loadConfig();
    expect(mod.API_URL).toBe("http://localhost:5000/api/v1");
  });
});

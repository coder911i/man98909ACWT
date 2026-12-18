import * as authApi from "./authApi";

// What actually reaches fetch. A call that adds an Authorization header must still say its
// body is JSON, or the server reads an empty body.
beforeEach(() => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ success: true }) }));
});

const sent = () => {
  const [url, options] = global.fetch.mock.calls[0];
  return { url, ...options };
};

test.each([
  ["changePassword", () => authApi.changePassword("old-pass", "new-pass-1", "tok"), "/auth/change-password", { currentPassword: "old-pass", newPassword: "new-pass-1" }],
  [
    "changeLogin",
    () => authApi.changeLogin("old-pass", { newEmail: "owner@example.com", newPassword: "new-pass-1" }, "tok"),
    "/auth/change-login",
    { currentPassword: "old-pass", newEmail: "owner@example.com", newPassword: "new-pass-1" },
  ],
])("%s sends JSON with both the token and the content type", async (_name, call, path, body) => {
  await call();
  expect(sent().url).toContain(path);
  expect(sent().method).toBe("POST");
  expect(sent().credentials).toBe("include");
  expect(sent().headers).toEqual({ "Content-Type": "application/json", Authorization: "Bearer tok" });
  expect(JSON.parse(sent().body)).toEqual(body);
});

test("getMe sends the token", async () => {
  await authApi.getMe("tok");
  expect(sent().url).toContain("/auth/me");
  expect(sent().headers.Authorization).toBe("Bearer tok");
});

test("login is sent as before", async () => {
  await authApi.login("a@example.com", "secret-pass");
  expect(sent().method).toBe("POST");
  expect(sent().credentials).toBe("include");
  expect(sent().headers).toEqual({ "Content-Type": "application/json" });
  expect(JSON.parse(sent().body)).toEqual({ email: "a@example.com", password: "secret-pass" });
});

import { uploadProductVideo } from "./productVideoApi";

// A stand-in for the browser's XMLHttpRequest that the test drives by hand.
let requests;
class FakeRequest {
  constructor() {
    this.headers = {};
    this.upload = {};
    requests.push(this);
  }
  open(method, url) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name, value) {
    this.headers[name] = value;
  }
  send(body) {
    this.body = body;
  }
  abort() {
    this.onabort();
  }
  respond(status, text) {
    this.status = status;
    this.responseText = text;
    this.onload();
  }
}

const realRequest = window.XMLHttpRequest;
beforeEach(() => {
  requests = [];
  window.XMLHttpRequest = FakeRequest;
});
afterAll(() => {
  window.XMLHttpRequest = realRequest;
});

const video = new File(["abc"], "clip.mp4", { type: "video/mp4" });

describe("uploadProductVideo", () => {
  it("posts the file in the 'video' field with the admin token", async () => {
    const pending = uploadProductVideo("p1", video, "tok");
    const [request] = requests;

    expect(request.method).toBe("POST");
    expect(request.url).toMatch(/\/api\/v1\/products\/p1\/video$/);
    expect(request.headers).toEqual({ Authorization: "Bearer tok" }); // the browser sets Content-Type
    expect(request.body.get("video").name).toBe("clip.mp4");

    request.respond(201, JSON.stringify({ success: true, data: { videoUrl: "/uploads/v.mp4" } }));
    await expect(pending).resolves.toMatchObject({ ok: true, status: 201, data: { videoUrl: "/uploads/v.mp4" } });
  });

  it("reports how much has been sent", () => {
    const onProgress = jest.fn();
    uploadProductVideo("p1", video, "tok", { onProgress });

    requests[0].upload.onprogress({ lengthComputable: true, loaded: 25, total: 100 });
    requests[0].upload.onprogress({ lengthComputable: false, loaded: 50, total: 0 });

    expect(onProgress.mock.calls).toEqual([[25]]);
  });

  it("passes the server's reason back instead of throwing", async () => {
    const pending = uploadProductVideo("p1", video, "tok");
    requests[0].respond(400, JSON.stringify({ success: false, message: "Only MP4 and WebM videos are allowed" }));
    await expect(pending).resolves.toMatchObject({ ok: false, message: "Only MP4 and WebM videos are allowed" });
  });

  it("explains a 413 that comes from a proxy as an HTML page", async () => {
    const pending = uploadProductVideo("p1", video, "tok");
    requests[0].respond(413, "<html>Request Entity Too Large</html>");
    await expect(pending).resolves.toMatchObject({ ok: false, status: 413, message: expect.stringMatching(/too large/) });
  });

  it("fails like fetch does when the server cannot be reached", async () => {
    const pending = uploadProductVideo("p1", video, "tok");
    requests[0].onerror();
    await expect(pending).rejects.toBeInstanceOf(TypeError);
  });

  it("can be cancelled part of the way through", async () => {
    const controller = new AbortController();
    const pending = uploadProductVideo("p1", video, "tok", { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("sends nothing if it was cancelled before it started", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(uploadProductVideo("p1", video, "tok", { signal: controller.signal })).rejects.toMatchObject({
      name: "AbortError",
    });
    expect(requests).toHaveLength(0);
  });
});

const fs = require('fs');
const os = require('os');
const path = require('path');
const { isInside, copyMissing, prepareUploads } = require('../src/services/uploadsStorage');

let root;
let app; // stands in for the deployed app folder
let bundled; // its committed uploads folder
let persistent; // UPLOADS_DIR, outside the app

const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};
const read = (file) => fs.readFileSync(file, 'utf8');

const logger = () => ({ log: jest.fn(), warn: jest.fn(), error: jest.fn() });
const options = (over = {}) => ({ uploadsDir: persistent, bundledDir: bundled, appRoot: app, nodeEnv: 'production', ...over });

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'astro-storage-'));
  app = path.join(root, 'app');
  bundled = path.join(app, 'uploads');
  persistent = path.join(root, 'persistent-uploads');
  fs.mkdirSync(bundled, { recursive: true });
});

afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe('isInside', () => {
  it('is true for the same folder and for anything below it', () => {
    expect(isInside(app, app)).toBe(true);
    expect(isInside(app, path.join(app, 'uploads'))).toBe(true);
    expect(isInside(app, path.join(app, 'a', 'b', 'c'))).toBe(true);
  });

  it('is false for a sibling, a parent, or a folder whose name merely starts with the same letters', () => {
    expect(isInside(app, persistent)).toBe(false);
    expect(isInside(app, root)).toBe(false);
    expect(isInside(app, `${app}-uploads`)).toBe(false);
    expect(isInside(app, path.join(root, '..hidden'))).toBe(false);
  });
});

describe('copyMissing', () => {
  it('copies files, keeping the folder layout', async () => {
    write(path.join(bundled, 'products', 'p1', 'a_full.webp'), 'A');
    write(path.join(bundled, 'subcategories', 's.webp'), 'S');
    expect(await copyMissing(bundled, persistent)).toBe(2);
    expect(read(path.join(persistent, 'products', 'p1', 'a_full.webp'))).toBe('A');
    expect(read(path.join(persistent, 'subcategories', 's.webp'))).toBe('S');
  });

  it('never overwrites a file that is already there', async () => {
    write(path.join(bundled, 'products', 'p1', 'a.webp'), 'OLD COMMITTED COPY');
    write(path.join(persistent, 'products', 'p1', 'a.webp'), 'NEWER FILE ON THE SERVER');
    expect(await copyMissing(bundled, persistent)).toBe(0);
    expect(read(path.join(persistent, 'products', 'p1', 'a.webp'))).toBe('NEWER FILE ON THE SERVER');
  });

  it('never deletes anything - files only the persistent folder has are kept', async () => {
    write(path.join(bundled, 'products', 'p1', 'a.webp'), 'A');
    write(path.join(persistent, 'products', 'p9', 'uploaded-on-server.webp'), 'KEEP ME');
    await copyMissing(bundled, persistent);
    expect(read(path.join(persistent, 'products', 'p9', 'uploaded-on-server.webp'))).toBe('KEEP ME');
    expect(read(path.join(bundled, 'products', 'p1', 'a.webp'))).toBe('A'); // source untouched
  });

  it('fills in only what is missing and is safe to run again', async () => {
    write(path.join(bundled, 'products', 'p1', 'a.webp'), 'A');
    write(path.join(bundled, 'products', 'p1', 'b.webp'), 'B');
    write(path.join(persistent, 'products', 'p1', 'a.webp'), 'A');
    expect(await copyMissing(bundled, persistent)).toBe(1);
    expect(await copyMissing(bundled, persistent)).toBe(0);
    expect(read(path.join(persistent, 'products', 'p1', 'b.webp'))).toBe('B');
  });

  it('does nothing when the source folder does not exist', async () => {
    expect(await copyMissing(path.join(root, 'nope'), persistent)).toBe(0);
    expect(fs.existsSync(persistent)).toBe(false);
  });
});

describe('prepareUploads', () => {
  it('says where images are stored and copies the committed images across', async () => {
    write(path.join(bundled, 'products', 'p1', 'a.webp'), 'A');
    const log = logger();
    const result = await prepareUploads(options(), log);
    expect(result.copied).toBe(1);
    expect(log.log).toHaveBeenCalledWith(`[uploads] Storing images in ${persistent}`);
    expect(log.log).toHaveBeenCalledWith(expect.stringMatching(/Copied 1 image file\(s\)/));
    expect(log.warn).not.toHaveBeenCalled();
    expect(read(path.join(persistent, 'products', 'p1', 'a.webp'))).toBe('A');
  });

  it('creates the folder when it does not exist yet', async () => {
    await prepareUploads(options(), logger());
    expect(fs.statSync(persistent).isDirectory()).toBe(true);
  });

  it('keeps images uploaded on the server across restarts (a second run changes nothing)', async () => {
    write(path.join(bundled, 'products', 'p1', 'a.webp'), 'A');
    await prepareUploads(options(), logger());
    write(path.join(persistent, 'products', 'p2', 'new-upload.webp'), 'NEW');
    const log = logger();
    const result = await prepareUploads(options(), log);
    expect(result.copied).toBe(0);
    expect(read(path.join(persistent, 'products', 'p2', 'new-upload.webp'))).toBe('NEW');
    expect(log.log).not.toHaveBeenCalledWith(expect.stringMatching(/Copied/));
  });

  it('warns in production when images would be kept inside the app folder', async () => {
    const log = logger();
    await prepareUploads(options({ uploadsDir: bundled }), log);
    expect(log.warn).toHaveBeenCalledWith(expect.stringMatching(/inside the app folder.*UPLOADS_DIR/));
  });

  it('stays quiet about that outside production (local development)', async () => {
    const log = logger();
    await prepareUploads(options({ uploadsDir: bundled, nodeEnv: 'development' }), log);
    expect(log.warn).not.toHaveBeenCalled();
    expect(log.error).not.toHaveBeenCalled();
  });

  it('does not copy when UPLOADS_DIR is nested inside the committed uploads folder', async () => {
    write(path.join(bundled, 'products', 'p1', 'a.webp'), 'A');
    const nested = path.join(bundled, 'data');
    const log = logger();
    // outside-the-app check is bypassed by pointing appRoot elsewhere, so only the nesting guard is exercised
    const result = await prepareUploads(options({ uploadsDir: nested, appRoot: path.join(root, 'elsewhere') }), log);
    expect(result.copied).toBe(0);
    expect(fs.existsSync(path.join(nested, 'products'))).toBe(false);
  });

  it('reports a folder it cannot use instead of crashing', async () => {
    const blocker = path.join(root, 'a-file');
    fs.writeFileSync(blocker, 'x');
    const log = logger();
    const result = await prepareUploads(options({ uploadsDir: path.join(blocker, 'uploads') }), log);
    expect(result.error).toBeDefined();
    expect(log.error).toHaveBeenCalledWith(expect.stringMatching(/Problem with the uploads folder.*will fail/));
  });
});

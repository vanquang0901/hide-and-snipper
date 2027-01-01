import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InputManager } from "./InputManager";

/** Khung hình giả: đủ những gì InputManager cần ở một phần tử canvas. */
class FakeCanvas extends EventTarget {
  requests = 0;
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 800, height: 600 };
  }
  requestPointerLock() {
    this.requests++;
  }
}

type Doc = EventTarget & { pointerLockElement: unknown; exitPointerLock(): void };

let el: FakeCanvas;
let doc: Doc;
let win: EventTarget;
let input: InputManager;
let clock = 0;

function setup(platform = "Win32") {
  el = new FakeCanvas();
  doc = Object.assign(new EventTarget(), { pointerLockElement: null as unknown, exitPointerLock() {} });
  win = new EventTarget();
  clock = 1000;
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", doc);
  vi.stubGlobal("navigator", { platform });
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  input = new InputManager(el as unknown as HTMLElement);
}

function mouse(target: EventTarget, type: string, button: number, x: number, y: number, extra: Record<string, unknown> = {}) {
  target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { button, clientX: x, clientY: y, movementX: 0, movementY: 0, ctrlKey: false, ...extra }));
}
const down = (button: number, x = 400, y = 300, extra?: Record<string, unknown>) => mouse(el, "mousedown", button, x, y, extra);
const up = (button: number, x = 400, y = 300) => mouse(win, "mouseup", button, x, y);
/** Kéo con trỏ theo chiều ngang, mỗi bước 10 điểm ảnh. */
function drag(fromX: number, toX: number, y = 300) {
  for (let x = fromX + 10; x <= toX; x += 10) mouse(doc, "mousemove", 0, x, y, { movementX: 10 });
}
function grantLock() {
  doc.pointerLockElement = el;
  doc.dispatchEvent(new Event("pointerlockchange"));
}
const denyLock = () => doc.dispatchEvent(new Event("pointerlockerror"));

beforeEach(() => setup());
afterEach(() => {
  input.dispose();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Chuột đã khoá", () => {
  beforeEach(grantLock);

  it("nhấn xuống là bấm ngay, chỉ trong một khung hình", () => {
    down(0);
    expect(input.mouseHit(0)).toBe(true);
    expect(input.mousePressed(0)).toBe(true);
    expect(input.mouse(0)).toBe(true);
    input.endFrame();
    expect(input.mouseHit(0)).toBe(false);
    expect(input.mouse(0)).toBe(true);
    up(0);
    expect(input.mouseHit(0)).toBe(false);
    expect(input.mouse(0)).toBe(false);
  });

  it("rê chuột là xoay, không cần giữ nút", () => {
    mouse(doc, "mousemove", 0, 400, 300, { movementX: 25, movementY: -5 });
    expect(input.lookX).toBe(25);
    expect(input.lookY).toBe(-5);
  });
});

describe("Chuột chưa khoá: kéo để xoay", () => {
  it("giữ chuột phải rồi kéo chỉ xoay góc nhìn, không tính là bấm nút nào", () => {
    down(2, 300);
    expect(input.mouseHit(2)).toBe(false);
    drag(300, 450);
    expect(input.lookX).toBe(150);
    up(2, 450);
    expect(input.mouseHit(2)).toBe(false);
    expect(input.mouseHit(0)).toBe(false);
  });

  it("giữ chuột trái rồi kéo cũng không bóp cò", () => {
    down(0, 300);
    drag(300, 450);
    expect(input.lookX).toBe(150);
    up(0, 450);
    expect(input.mouseHit(0)).toBe(false);
    input.endFrame();
    expect(input.mouseHit(0)).toBe(false);
  });

  it("kéo đi rồi kéo về chỗ cũ vẫn là kéo", () => {
    down(0, 300);
    drag(300, 400);
    mouse(doc, "mousemove", 0, 300, 300, { movementX: -100 });
    up(0, 300);
    expect(input.mouseHit(0)).toBe(false);
  });

  it("bấm rồi nhả tại chỗ mới là một lần bấm, tính lúc nhả", () => {
    down(0);
    expect(input.mouseHit(0)).toBe(false);
    input.endFrame();
    mouse(doc, "mousemove", 0, 402, 301, { movementX: 2, movementY: 1 });
    up(0, 402, 301);
    expect(input.mouseHit(0)).toBe(true);
    input.endFrame();
    expect(input.mouseHit(0)).toBe(false);
  });

  it("nét vẽ vẫn bắt đầu ngay khi nhấn xuống", () => {
    down(0);
    expect(input.mousePressed(0)).toBe(true);
    expect(input.mouse(0)).toBe(true);
    input.endFrame();
    expect(input.mousePressed(0)).toBe(false);
  });

  it("không giữ nút thì rê chuột không xoay", () => {
    mouse(doc, "mousemove", 0, 500, 300, { movementX: 40 });
    expect(input.lookX).toBe(0);
  });
});

describe("Lần bấm để khoá chuột", () => {
  beforeEach(() => {
    input.autoLock = true;
  });

  it("chỉ xin khoá khi trận đang cần chuột", () => {
    input.autoLock = false;
    down(0);
    up(0);
    expect(el.requests).toBe(0);
    expect(input.mouseHit(0)).toBe(true);
  });

  it("chuột phải cũng xin khoá chuột", () => {
    down(2);
    expect(el.requests).toBe(1);
  });

  it("khoá được sau khi nhả: lần bấm đó không được tính", () => {
    down(0);
    expect(el.requests).toBe(1);
    up(0);
    expect(input.mouseHit(0)).toBe(false);
    grantLock();
    expect(input.locked).toBe(true);
    expect(input.mouseHit(0)).toBe(false);
    input.endFrame();
    clock += 1000;
    input.endFrame();
    expect(input.mouseHit(0)).toBe(false);
    // Từ giờ chuột đã khoá: nhấn là bắn ngay.
    down(0);
    expect(input.mouseHit(0)).toBe(true);
  });

  it("khoá được trong lúc còn giữ nút: nhả ra cũng không tính", () => {
    down(0);
    grantLock();
    up(0);
    expect(input.mouseHit(0)).toBe(false);
  });

  it("trình duyệt từ chối khoá trước khi nhả: bấm có hiệu lực ngay lúc nhả", () => {
    down(0);
    denyLock();
    up(0);
    expect(input.mouseHit(0)).toBe(true);
  });

  it("trình duyệt từ chối khoá sau khi nhả: lúc đó lần bấm mới được tính", () => {
    down(0);
    up(0);
    expect(input.mouseHit(0)).toBe(false);
    denyLock();
    expect(input.mouseHit(0)).toBe(true);
  });

  it("trình duyệt im lặng: hết thời gian chờ thì lần bấm được tính ở khung hình sau", () => {
    down(0);
    up(0);
    input.endFrame();
    expect(input.mouseHit(0)).toBe(false);
    clock += 300;
    input.endFrame();
    expect(input.mouseHit(0)).toBe(true);
    input.endFrame();
    expect(input.mouseHit(0)).toBe(false);
  });

  it("bị từ chối khoá thì kéo vẫn không thành bấm", () => {
    down(2, 300);
    denyLock();
    drag(300, 420);
    up(2, 420);
    expect(input.mouseHit(2)).toBe(false);
    expect(input.lookX).toBe(120);
  });
});

describe("Nút chuột bị kẹt vì mất mouseup", () => {
  it("nhả chuột phải ở ngoài khung: lần rê chuột kế tiếp báo không còn giữ thì nhả nút", () => {
    down(2, 300);
    mouse(doc, "mousemove", 0, 340, 300, { movementX: 40, buttons: 2 });
    expect(input.mouse(2)).toBe(true);
    expect(input.lookX).toBe(40);
    input.endFrame();
    // Không có mouseup. Chuột quay lại khung hình, không nút nào được giữ.
    mouse(doc, "mousemove", 0, 500, 300, { movementX: 160, buttons: 0 });
    expect(input.mouse(2)).toBe(false);
    expect(input.lookX).toBe(0);
    expect(input.mouseHit(2)).toBe(false);
  });

  it("nét cọ không chạy mãi khi mất mouseup của chuột trái", () => {
    down(0, 300);
    mouse(doc, "mousemove", 0, 320, 300, { movementX: 20, buttons: 1 });
    expect(input.mouse(0)).toBe(true);
    mouse(doc, "mousemove", 0, 400, 300, { movementX: 80, buttons: 0 });
    expect(input.mouse(0)).toBe(false);
  });

  it("đang giữ cả hai nút, nhả một nút thì nút kia vẫn giữ", () => {
    down(0, 300);
    down(2, 300);
    mouse(doc, "mousemove", 0, 320, 300, { movementX: 20, buttons: 1 });
    expect(input.mouse(0)).toBe(true);
    expect(input.mouse(2)).toBe(false);
  });

  it("nút do API kiểm thử giữ thì không bị chuột thật nhả hộ", () => {
    input.holdButton(0, true);
    mouse(doc, "mousemove", 0, 320, 300, { movementX: 20, buttons: 0 });
    expect(input.mouse(0)).toBe(true);
    input.holdButton(0, false);
    expect(input.mouse(0)).toBe(false);
  });
});

describe("Ctrl + bấm trên macOS", () => {
  it("được coi là chuột phải", () => {
    input.dispose();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    setup("MacIntel");
    down(0, 400, 300, { ctrlKey: true });
    expect(input.mouse(2)).toBe(true);
    expect(input.mouse(0)).toBe(false);
    up(0);
    expect(input.mouse(2)).toBe(false);
    expect(input.mouseHit(2)).toBe(true);
    expect(input.mouseHit(0)).toBe(false);
  });

  it("kéo bằng Ctrl + nút trái vẫn được coi là đang giữ chuột phải", () => {
    input.dispose();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    setup("MacIntel");
    down(0, 300, 300, { ctrlKey: true });
    mouse(doc, "mousemove", 0, 340, 300, { movementX: 40, buttons: 1 });
    expect(input.mouse(2)).toBe(true);
    expect(input.lookX).toBe(40);
  });

  it("trên hệ khác vẫn là chuột trái", () => {
    down(0, 400, 300, { ctrlKey: true });
    expect(input.mouse(0)).toBe(true);
    expect(input.mouse(2)).toBe(false);
  });
});

/** Con trỏ đi quá ngần này điểm ảnh khi đang giữ nút thì là kéo để xoay, không còn là một lần bấm. */
const DRAG_PX = 6;
/** Chờ tối đa ngần này mili giây để biết trình duyệt có chịu khoá chuột hay không. */
const LOCK_WAIT_MS = 250;

/**
 * Gom bàn phím + chuột thành trạng thái hỏi được theo khung hình.
 * Dùng `KeyboardEvent.code` nên không phụ thuộc bố cục bàn phím (AZERTY, Telex...).
 *
 * Chuột có hai chế độ:
 * - Đã khoá (pointer lock): rê chuột là xoay, nhấn nút là bấm ngay (`mouseHit`).
 * - Chưa khoá (trình duyệt từ chối hoặc chưa kịp khoá): giữ nút trái hoặc phải rồi kéo để xoay.
 *   Khi đó nhấn xuống chưa phải là bấm: chỉ khi nhả ra mà không kéo mới tính là một lần bấm,
 *   để kéo xoay góc nhìn không vô tình bóp cò hay bật ống ngắm. Lần bấm dùng để khoá chuột
 *   cũng không được tính.
 */
export class InputManager {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private buttons = [false, false, false];
  /** Nút vừa được nhấn xuống trong khung hình này, chưa biết là bấm hay kéo. */
  private buttonDown = [false, false, false];
  /** Một lần bấm có chủ đích trong khung hình này. */
  private buttonClicked = [false, false, false];
  /** Các lần nhấn bắt đầu khi chuột chưa khoá, đang chờ xem là bấm hay kéo. */
  private presses: ({ x: number; y: number; dragged: boolean } | null)[] = [null, null, null];
  /** Các lần bấm đang chờ kết quả xin khoá chuột: khoá được thì bỏ, không được thì tính. */
  private waiting: number[] = [];
  private lockDeadline = 0;
  private ctrlAsRight = false;
  /** Nút do API kiểm thử giữ hộ: không đối chiếu với trạng thái chuột thật. */
  private forced = [false, false, false];
  private readonly mac: boolean;
  private dx = 0;
  private dy = 0;
  private wheelAcc = 0;
  /** Vị trí con trỏ trên canvas, chuẩn hoá -1..1 (y hướng lên). */
  cursorX = 0;
  cursorY = 0;
  locked = false;
  /** Bật khi đang trong trận: chặn phím tắt mặc định của trình duyệt (Space, Tab...). */
  capture = false;
  /** Bật khi trận đang cần chuột: nhấn nút nào lên khung hình cũng xin khoá chuột. */
  autoLock = false;
  onLockChange: ((locked: boolean) => void) | null = null;

  private readonly handlers: [EventTarget, string, EventListener, AddEventListenerOptions?][] = [];

  constructor(private el: HTMLElement) {
    this.mac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform ?? "");
    const on = <K extends Event>(t: EventTarget, type: string, fn: (e: K) => void, opts?: AddEventListenerOptions) => {
      t.addEventListener(type, fn as EventListener, opts);
      this.handlers.push([t, type, fn as EventListener, opts]);
    };
    on<KeyboardEvent>(window, "keydown", (e) => {
      if (isTyping(e)) return;
      if (this.capture && BLOCKED.has(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    on<KeyboardEvent>(window, "keyup", (e) => {
      this.keys.delete(e.code);
    });
    on(window, "blur", () => {
      this.keys.clear();
      this.buttons.fill(false);
      this.presses.fill(null);
      this.waiting.length = 0;
      this.ctrlAsRight = false;
      this.forced.fill(false);
    });
    const track = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      this.cursorX = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.cursorY = -(((e.clientY - r.top) / r.height) * 2 - 1);
    };
    on<MouseEvent>(el, "mousedown", (e) => {
      track(e);
      let b = e.button;
      // Trên macOS, Ctrl + bấm là bấm chuột phải nhưng có trình duyệt vẫn báo là nút trái.
      if (b === 0 && e.ctrlKey && this.mac) {
        b = 2;
        this.ctrlAsRight = true;
      }
      if (b > 2) return;
      this.buttons[b] = true;
      this.buttonDown[b] = true;
      if (this.locked) {
        this.buttonClicked[b] = true;
        return;
      }
      this.presses[b] = { x: e.clientX, y: e.clientY, dragged: false };
      if (this.autoLock) this.requestLock();
    });
    on<MouseEvent>(window, "mouseup", (e) => {
      let b = e.button;
      if (b === 0 && this.ctrlAsRight) {
        b = 2;
        this.ctrlAsRight = false;
      }
      if (b > 2) return;
      this.buttons[b] = false;
      const press = this.presses[b];
      this.presses[b] = null;
      // Khoá được chuột ngay trong lúc giữ nút: lần nhấn đó chỉ để lấy chuột, không tính là bấm.
      if (!press || press.dragged || this.locked) return;
      if (this.lockDeadline > 0) this.waiting.push(b);
      else this.buttonClicked[b] = true;
    });
    on<MouseEvent>(document, "mousemove", (e) => {
      if (typeof e.buttons === "number") this.syncButtons(e.buttons);
      if (!this.locked) {
        track(e);
        for (const press of this.presses) {
          if (press && !press.dragged && Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG_PX) press.dragged = true;
        }
      }
      // Khi chưa khoá chuột vẫn cho xoay bằng cách giữ nút chuột và kéo.
      if (this.locked || this.buttons[0] || this.buttons[2]) {
        this.dx += e.movementX;
        this.dy += e.movementY;
      }
    });
    on<WheelEvent>(
      el,
      "wheel",
      (e) => {
        if (this.capture) e.preventDefault();
        this.wheelAcc += e.deltaY;
      },
      { passive: false },
    );
    on<MouseEvent>(el, "contextmenu", (e) => e.preventDefault());
    on(document, "pointerlockchange", () => {
      this.locked = document.pointerLockElement === this.el;
      if (this.locked) this.lockSettled(true);
      this.onLockChange?.(this.locked);
    });
    on(document, "pointerlockerror", () => this.lockSettled(false));
  }

  down(code: string) {
    return this.keys.has(code);
  }
  /** Đúng một khung hình khi phím vừa được nhấn. */
  hit(code: string) {
    return this.pressed.has(code);
  }
  /** Nút đang được giữ. */
  mouse(button: number) {
    return this.buttons[button];
  }
  /** Đúng một khung hình khi nút vừa được nhấn xuống, dù sau đó là bấm hay kéo (dùng cho nét vẽ). */
  mousePressed(button: number) {
    return this.buttonDown[button];
  }
  /**
   * Đúng một khung hình cho một lần bấm có chủ đích: bắn, đặt phân thân, bật ống ngắm...
   * Chuột đã khoá thì là lúc nhấn xuống; chưa khoá thì là lúc nhả ra mà không kéo.
   */
  mouseHit(button: number) {
    return this.buttonClicked[button];
  }
  get lookX() {
    return this.dx;
  }
  get lookY() {
    return this.dy;
  }
  /** Số nấc cuộn trong khung hình này (âm = cuộn lên). */
  get wheel() {
    return this.wheelAcc === 0 ? 0 : Math.sign(this.wheelAcc);
  }
  axis(neg: string, pos: string) {
    return (this.keys.has(pos) ? 1 : 0) - (this.keys.has(neg) ? 1 : 0);
  }

  /**
   * Nhả nút ở ngoài khung trình duyệt (hoặc trên một bảng chọn của hệ thống) thì trang không nhận được
   * `mouseup`, và nút đó sẽ bị coi là còn giữ mãi: góc nhìn cứ xoay theo chuột, nét cọ cứ chạy.
   * Mỗi lần chuột di chuyển, đối chiếu lại với `buttons` của sự kiện để nhả những nút thật ra đã thả.
   */
  private syncButtons(mask: number) {
    const left = (mask & 1) !== 0;
    const held = [left && !this.ctrlAsRight, (mask & 4) !== 0, (mask & 2) !== 0 || (left && this.ctrlAsRight)];
    for (let b = 0; b < 3; b++) {
      if (this.buttons[b] && !held[b] && !this.forced[b]) {
        this.buttons[b] = false;
        this.presses[b] = null;
      }
    }
    if (!left) this.ctrlAsRight = false;
  }

  requestLock() {
    if (this.locked) return;
    this.lockDeadline = performance.now() + LOCK_WAIT_MS;
    try {
      const p = this.el.requestPointerLock() as unknown;
      if (p && typeof (p as Promise<void>).catch === "function") (p as Promise<void>).catch(() => this.lockSettled(false));
    } catch {
      /* trình duyệt không hỗ trợ: vẫn chơi được bằng kéo chuột / phím mũi tên */
      this.lockSettled(false);
    }
  }

  /** Đã biết kết quả xin khoá chuột: không khoá được thì các lần bấm đang chờ mới được tính. */
  private lockSettled(ok: boolean) {
    this.lockDeadline = 0;
    if (!ok) for (const b of this.waiting) this.buttonClicked[b] = true;
    this.waiting.length = 0;
  }

  exitLock() {
    if (document.pointerLockElement === this.el) document.exitPointerLock();
  }

  /** Dùng trong kiểm thử tự động: giả lập một lần nhấn phím/chuột trong khung hình tới. */
  inject(codeOrButton: string | number) {
    if (typeof codeOrButton === "number") {
      this.buttonDown[codeOrButton] = true;
      this.buttonClicked[codeOrButton] = true;
    } else this.pressed.add(codeOrButton);
  }

  /** Kiểm thử tự động: giữ hoặc nhả một phím. */
  hold(code: string, on: boolean) {
    if (on) this.keys.add(code);
    else this.keys.delete(code);
  }

  /** Kiểm thử tự động: giữ hoặc nhả một nút chuột. */
  holdButton(button: number, on: boolean) {
    if (on && !this.buttons[button]) {
      this.buttonDown[button] = true;
      this.buttonClicked[button] = true;
    }
    this.buttons[button] = on;
    this.forced[button] = on;
  }

  /** Kiểm thử tự động: đặt con trỏ tại toạ độ chuẩn hoá. */
  point(x: number, y: number) {
    this.cursorX = x;
    this.cursorY = y;
  }

  /** Kiểm thử tự động: giả lập rê chuột trong khung hình tới. */
  nudge(dx: number, dy: number) {
    this.dx += dx;
    this.dy += dy;
  }

  endFrame() {
    this.pressed.clear();
    this.buttonDown.fill(false);
    this.buttonClicked.fill(false);
    this.dx = 0;
    this.dy = 0;
    this.wheelAcc = 0;
    // Trình duyệt im lặng quá lâu: coi như không khoá được, lần bấm đang chờ có hiệu lực ở khung hình sau.
    if (this.lockDeadline > 0 && performance.now() > this.lockDeadline) this.lockSettled(false);
  }

  dispose() {
    for (const [t, type, fn, opts] of this.handlers) t.removeEventListener(type, fn, opts);
    this.handlers.length = 0;
    this.exitLock();
  }
}

const BLOCKED = new Set(["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyF", "Digit1", "Digit2", "Digit3"]);

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  if (!t) return false;
  // Ô chọn màu của bảng vẽ không nhận chữ: phím tắt của game vẫn phải chạy.
  if (t.tagName === "INPUT") return (t as HTMLInputElement).type !== "color";
  return t.tagName === "TEXTAREA" || t.isContentEditable;
}

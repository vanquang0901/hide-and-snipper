import { useState, type ReactNode } from "react";
import type { Role, RoleChoice, Settings } from "../core/types";
import type { Modal } from "../core/UIManager";
import { Btn } from "./Menus";
import { useUI } from "./useUI";

function Shell({ title, children, onClose, wide }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <div className="sc-modal" role="dialog" aria-modal aria-label={title}>
      <div className={`sc-modal__card${wide ? " sc-modal__card--wide" : ""}`}>
        <header>
          <h3>{title}</h3>
          <button type="button" className="sc-modal__x" aria-label="Đóng" onClick={onClose}>
            ✕
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  return (
    <label className="sc-field">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <b>{format ? format(value) : `${Math.round(value * 100)}%`}</b>
    </label>
  );
}

function SettingsBody({ settings }: { settings: Settings }) {
  const ui = useUI();
  return (
    <div className="sc-settings">
      <h4>Điều khiển</h4>
      <Slider label="Độ nhạy chuột" value={settings.sensitivity} min={0.3} max={2.5} step={0.05} format={(v) => `×${v.toFixed(2)}`} onChange={(v) => ui.settings({ sensitivity: v })} />
      <label className="sc-field sc-field--check">
        <span>Đảo trục dọc</span>
        <input type="checkbox" checked={settings.invertY} onChange={(e) => ui.settings({ invertY: e.target.checked })} />
      </label>
      <label className="sc-field sc-field--check">
        <span>Hiện gợi ý từng pha</span>
        <input type="checkbox" checked={settings.hints} onChange={(e) => ui.settings({ hints: e.target.checked })} />
      </label>
      <h4>Âm thanh</h4>
      <Slider label="Tổng" value={settings.master} min={0} max={1} step={0.05} onChange={(v) => ui.settings({ master: v })} />
      <Slider label="Nhạc nền" value={settings.music} min={0} max={1} step={0.05} onChange={(v) => ui.settings({ music: v })} />
      <Slider label="Hiệu ứng" value={settings.sfx} min={0} max={1} step={0.05} onChange={(v) => ui.settings({ sfx: v })} />
      <h4>Đồ hoạ</h4>
      <div className="sc-field">
        <span>Chất lượng</span>
        <div className="sc-seg">
          {(["low", "medium", "high"] as const).map((q) => (
            <button key={q} type="button" className={settings.quality === q ? "on" : ""} onClick={() => ui.settings({ quality: q })}>
              {q === "low" ? "Thấp" : q === "medium" ? "Vừa" : "Cao"}
            </button>
          ))}
        </div>
      </div>
      <p className="sc-note">Thấp: tắt bóng đổ, độ phân giải gốc. Cao: bóng 4K, khử răng cưa mịn hơn.</p>
    </div>
  );
}

const HIDER_KEYS: [string, string][] = [
  ["W A S D", "Trượt đi theo hướng camera: hình nhân giữ nguyên tư thế như một bức tượng"],
  ["Chuột / ← → ↑ ↓", "Xoay camera · cuộn để kéo gần / xa. Nếu chuột không khoá được: giữ nút trái hoặc phải rồi kéo để xoay"],
  ["Shift", "Trượt nhanh (dễ bị chú ý hơn)"],
  ["Space", "Nhảy"],
  ["Z", "Đổi tư thế: đứng, dang ngang, dang tay chân, gồng tay, chụm tay lên đầu, giơ một tay, cúi gập, gập đôi, quỳ, cuộn tròn, ngồi, nằm (Shift + Z: lùi lại)"],
  ["B", "Mở / đóng bảng màu để tự tay vẽ nguỵ trang lên nhân vật"],
  ["Trong bảng vẽ", "Chuột trái: vẽ, góc nhìn đứng yên khi cọ đang chạy · xoay quanh nhân vật: nút Xoay trái / Mặt kia / Xoay phải, công cụ Xoay (R) rồi kéo chuột trái, kéo chuột phải, hoặc phím mũi tên · cuộn: lại gần · Q / E: xoay người · Alt + bấm hoặc I: hút màu cảnh vật · [ ]: cỡ cọ · Ctrl + Z: hoàn tác"],
  ["E", "Nguỵ trang nhanh theo vật thể gần nhất (bấm lại để lấy màu mới / tắt)"],
  ["1 · 2 · 3", "Chọn phân thân → chuột trái đặt · chuột phải huỷ. Phân thân đứng im tại chỗ, chép y dáng và màu vẽ của bạn lúc đó"],
  ["X", "Thu hồi phân thân đang chọn"],
  ["G", "Chạy Ma: phân thân lao tới điểm đang nhìn rồi đứng im ở đó (chế độ có mở)"],
  ["F", "Hoán Đổi: đổi chỗ với phân thân (chế độ có mở)"],
  ["Enter", "Bỏ qua pha chuẩn bị khi đã sẵn sàng"],
];

const SEEKER_KEYS: [string, string][] = [
  ["W A S D", "Đi bộ tự do khắp bản đồ"],
  ["Chuột / ← → ↑ ↓", "Xoay hướng nhìn. Nếu chuột không khoá được: giữ nút trái hoặc phải rồi kéo để xoay; kéo không làm súng nổ, bấm không kéo mới bắn"],
  ["Chuột phải", "Bật / tắt ống ngắm. Tắt: nhìn qua vai, đi nhanh. Bật: soi xa, đi chậm"],
  ["Shift", "Tắt ống ngắm: chạy · Bật ống ngắm: nín thở để giảm rung tay"],
  ["Space", "Nhảy (khi tắt ống ngắm)"],
  ["Cuộn chuột hoặc E / Q", "Thu phóng ×2 · ×4 · ×8 · ×12 khi bật ống ngắm"],
  ["Chuột trái", "Bắn (chỉ trong pha Săn tìm; Sniper Only phải bật ống ngắm mới bắn được)"],
  ["T · 1 · 2 · 3", "Leo lên đài quan sát gần nhất / đài số 1–3 · T lần nữa để xuống đất"],
  ["V", "Đổi góc nhìn: mắt thường / ống ngắm / từ trên cao"],
  ["R", "Nạp đạn"],
  ["F", "Đánh dấu mục tiêu: 🚩 nghi ngờ → ✅ chắc là giả → bỏ"],
  ["H", "Gợi ý vị trí (chỉ khi Luyện tập)"],
];

function HowTo({ role }: { role: Role }) {
  const [tab, setTab] = useState<Role>(role);
  const keys = tab === "hider" ? HIDER_KEYS : SEEKER_KEYS;
  return (
    <div className="sc-howto">
      <div className="sc-seg">
        <button type="button" className={tab === "hider" ? "on" : ""} onClick={() => setTab("hider")}>
          🥷 Hider
        </button>
        <button type="button" className={tab === "seeker" ? "on" : ""} onClick={() => setTab("seeker")}>
          🎯 Seeker
        </button>
      </div>
      <p className="sc-howto__goal">
        {tab === "hider"
          ? "Mục tiêu: sống sót tới khi hết giờ hoặc Seeker hết đạn. Bạn là một hình nhân trắng trơn: chọn tư thế, tự vẽ màu cảnh vật lên mình, rồi bày các phân thân đứng im ở những chỗ hợp lý để Seeker bắn nhầm. Seeker đi tuần khắp bản đồ: vẽ càng giống xung quanh càng khó bị nhận ra."
          : "Mục tiêu: bắn trúng tất cả Hider thật trước khi hết giờ. Đạn rất ít, bắn nhầm phân thân là mất một viên. Bạn đi lại tự do: lại gần mà soi, bật ống ngắm khi cần nhìn xa, leo đài quan sát để bao quát."}
      </p>
      <table>
        <tbody>
          {keys.map(([k, text]) => (
            <tr key={k}>
              <th>
                <kbd className="sc-key">{k}</kbd>
              </th>
              <td>{text}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="sc-howto__tells">
        <b>Dấu hiệu phân biệt người thật</b>
        <ul>
          <li>Phân thân đứng im như tượng: thứ gì vừa nhúc nhích, đổi chỗ chính là người thật.</li>
          <li>Các phân thân thở phập phồng theo cùng một nhịp; người thật lệch nhịp.</li>
          <li>Bóng dưới chân phân thân nhạt hơn, thỉnh thoảng chập chờn.</li>
          <li>Người thật hay ngoái đầu theo Seeker khi bị lại gần, bị soi lâu sẽ run và toát mồ hôi.</li>
          <li>Tiếng súng nổ gần làm người thật giật mình.</li>
        </ul>
      </div>
    </div>
  );
}

function Credits() {
  return (
    <div className="sc-credits">
      <p>
        <b>Shadow Clone – The Ultimate Hide &amp; Seek</b> là một trò chơi trốn tìm – bắn tỉa phong cách hoạt hình 3D, chơi ngay trên trình duyệt.
      </p>
      <ul>
        <li>
          <b>Nhân vật</b> — Miko, Bolt, Luna, Taro, Pepper, Koda (diện mạo Seeker) và hình nhân trắng của Hider: thiết kế gốc, dựng hoàn toàn bằng hình khối, không dùng tài nguyên bên ngoài.
        </li>
        <li>
          <b>Bản đồ</b> — Little Village, Wonder Park, Mystic Forest, Toy Factory, Tropical Island, Neon City: dựng thủ tục bằng mã.
        </li>
        <li>
          <b>Âm thanh</b> — nhạc nền và hiệu ứng tổng hợp trực tiếp bằng Web Audio, không có tệp ghi âm.
        </li>
        <li>
          <b>Công nghệ</b> — three.js, React, Next.js, TypeScript.
        </li>
      </ul>
      <p className="sc-note">Bản này chơi một mình với AI (mô phỏng cục bộ). Chưa có chơi mạng nhiều người.</p>
    </div>
  );
}

export function Modals({ modal, settings, inMatch, role }: { modal: Modal; settings: Settings; inMatch: boolean; role: RoleChoice }) {
  const ui = useUI();
  const [sub, setSub] = useState<"settings" | "howto" | null>(null);
  const [prev, setPrev] = useState(modal);
  if (prev !== modal) {
    setPrev(modal);
    setSub(null);
  }
  if (!modal) return null;
  const tab: Role = role === "seeker" ? "seeker" : "hider";

  if (modal === "pause") {
    if (sub === "settings")
      return (
        <Shell title="Cài đặt" onClose={() => setSub(null)}>
          <SettingsBody settings={settings} />
          <footer>
            <Btn kind="primary" onClick={() => setSub(null)}>
              Xong
            </Btn>
          </footer>
        </Shell>
      );
    if (sub === "howto")
      return (
        <Shell title="Cách chơi" wide onClose={() => setSub(null)}>
          <HowTo role={tab} />
          <footer>
            <Btn kind="primary" onClick={() => setSub(null)}>
              Đã hiểu
            </Btn>
          </footer>
        </Shell>
      );
    return (
      <Shell title="Tạm dừng" onClose={() => ui.dispatch({ type: "resume" })}>
        <div className="sc-pause">
          <Btn kind="primary" className="sc-btn--lg" onClick={() => ui.dispatch({ type: "resume" })}>
            <b>▶ Tiếp tục</b>
          </Btn>
          <Btn onClick={() => setSub("howto")}>❓ Cách chơi</Btn>
          <Btn onClick={() => setSub("settings")}>⚙️ Cài đặt</Btn>
          {inMatch && (
            <>
              <Btn onClick={() => ui.dispatch({ type: "rematch" })}>↻ Chơi lại từ đầu</Btn>
              <Btn kind="danger" back onClick={() => ui.dispatch({ type: "lobby" })}>
                Bỏ trận, về sảnh
              </Btn>
            </>
          )}
        </div>
      </Shell>
    );
  }

  const close = () => ui.modal(null);
  if (modal === "settings")
    return (
      <Shell title="Cài đặt" onClose={close}>
        <SettingsBody settings={settings} />
        <footer>
          <Btn kind="primary" onClick={close}>
            Xong
          </Btn>
        </footer>
      </Shell>
    );
  if (modal === "howto")
    return (
      <Shell title="Cách chơi" wide onClose={close}>
        <HowTo role={tab} />
        <footer>
          <Btn kind="primary" onClick={close}>
            Đã hiểu
          </Btn>
        </footer>
      </Shell>
    );
  return (
    <Shell title="Giới thiệu" onClose={close}>
      <Credits />
      <footer>
        <Btn kind="primary" onClick={close}>
          Đóng
        </Btn>
      </footer>
    </Shell>
  );
}

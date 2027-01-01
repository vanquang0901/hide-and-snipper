/**
 * Toàn bộ thông số cân bằng nằm ở đây. Không đặt số "cứng" trong các hệ thống gameplay:
 * muốn chỉnh độ khó, tốc độ, thời lượng thì sửa file này.
 */
export const BALANCE = {
  world: {
    gravity: 24,
    navCell: 0.5,
  },

  character: {
    radius: 0.36,
    height: 1.5,
    crouchHeight: 1.05,
    walkSpeed: 3.1,
    runSpeed: 5.9,
    crouchSpeed: 1.7,
    accel: 30,
    decel: 24,
    airControl: 0.4,
    jumpVelocity: 7.7,
    turnRate: 13,
    stepHeight: 0.34,
  },

  camouflage: {
    /** Khoảng cách tối đa tới bề mặt để bật nguỵ trang (m). */
    range: 2.3,
    /** 0..1: mức hoà màu tối đa. Không bao giờ = 1 để nhân vật không tàng hình hẳn. */
    effectiveness: 0.88,
    /** Mức hoà màu tối đa của nét vẽ tay: cao hơn nguỵ trang tự động, thưởng cho người vẽ khéo. */
    paintEffectiveness: 0.97,
    /**
     * Phủ một màu trơn thì vẫn lộ nguyên dáng người: chỉ đạt mức này. Muốn lên tối đa phải vẽ
     * thêm mảng màu thứ hai cũng khớp cảnh vật (hoa văn phá dáng), chiếm ít nhất `paintPatternShare`.
     */
    paintFlat: 0.8,
    paintPatternShare: 0.18,
    blendTime: 0.85,
    cooldown: 1.6,
    /** Khoảng cách màu được coi là lệch hoàn toàn với môi trường. */
    mismatchFull: 0.42,
    /** Độ "lộ" tối thiểu dù nguỵ trang hoàn hảo. */
    visibilityFloor: 0.1,
    crouchVisibility: 0.72,
    /** Bản đồ tối làm nguỵ trang hiệu quả hơn (nhân với độ lộ). */
    darkVisibility: 0.82,
  },

  clones: {
    count: 3,
    placeRange: 17,
    minSpacing: 1.25,
    repositionCooldown: 6,
    recallCooldown: 4,
    ghostRunRange: 22,
    ghostRunCooldown: 12,
    swapCooldown: 20,
    swapCharges: 2,
  },

  sniper: {
    zoomLevels: [2, 4, 8, 12] as const,
    baseFov: 58,
    shoulderFov: 42,
    magazine: 3,
    fireCooldown: 1.1,
    reloadTime: 2.2,
    range: 320,
    /**
     * Nới bán kính thân nhân vật khi dò tia (m). Khung nhận diện và đường đạn dùng chung
     * một giá trị, để thứ đang được khoanh là thứ sẽ trúng.
     */
    hitInflate: 0.1,
    /** Biên độ rung ống ngắm (radian) ở x1, nhân theo độ zoom. */
    sway: 0.00055,
    holdBreath: 4.5,
    breathRecover: 0.55,
    recoil: 0.018,
    zoomSmoothing: 9,
  },

  seeker: {
    /** Giới hạn ngước / cúi khi đi bộ. */
    pitchMin: -1.2,
    pitchMax: 1.05,
    towerSwitchTime: 1.0,
    /** Thời gian chờ giữa hai lần lên / xuống đài quan sát (giây). */
    towerSwitchCooldown: 6,
    overviewHeight: 34,
    /** Hệ số tốc độ đi khi đang nhìn qua ống ngắm. */
    scopedMove: 0.5,
    /** Rung tay tăng thêm khi vừa đi vừa ngắm (nhân theo tốc độ m/s). */
    moveSway: 0.9,
    /** Máy quay qua vai: lùi sau và lệch phải (m). */
    shoulderBack: 3.7,
    shoulderSide: 0.95,
    /** Seeker không đứng chồng lên Hider: khoảng cách tối thiểu (m). */
    bodyGap: 0.8,
    /**
     * Khung nhận diện chỉ hiện trong tầm này: càng nguỵ trang khéo càng phải lại gần mới thấy.
     * Tầm = near + (far - near) × độ lộ.
     */
    highlightNear: 9,
    highlightFar: 80,
    /**
     * Trong ống ngắm, mọi thứ gần hơn mức này (m) bị cắt khỏi khung hình và không cản đạn:
     * lan can, sàn đài quan sát của chính Seeker không bao giờ chắn tầm bắn.
     */
    scopeNear: 4.5,
    /** Giữ tâm ngắm lên mục tiêu bao lâu thì "soi kỹ" xong một nhịp (giây). */
    focusTime: 2.6,
  },

  /** AI Seeker: dùng khi người chơi làm Hider. Chỉ "nhìn" những gì quan sát được. */
  aiSeeker: {
    glanceDwell: [1.4, 3.6] as const,
    aimSpeed: 26,
    gazeRadius: 3.4,
    suspicionRate: 0.38,
    /** Seeker đi tuần nhớ lâu những gì đã ngờ: mức nghi ngờ nguội đi chậm khi không nhìn. */
    suspicionDecay: 0.012,
    moveBoost: 2.4,
    runBoost: 4.2,
    lockTime: 1.45,
    lockTrackSpeed: 2.6,
    hitRadius: 0.95,
    afterMissSuspicion: 0.7,
    shotCooldown: 2.4,
    reloadTime: 3,
    /** Tầm mắt khi đi tuần (m): xa hơn thì không nhận ra thân xác nào. */
    sightRange: 34,
    /** Đứng càng gần càng dễ sinh nghi: hệ số nhân từ `farFactor` (ở rìa tầm mắt) tới `nearFactor`. */
    nearFactor: 1.6,
    farFactor: 0.45,
    /**
     * Sát sạt thì thu mình thấp cũng không giúp gì: trong bán kính này độ gây chú ý có mức sàn
     * `closeNotice`, nhưng nguỵ trang càng khớp thì sàn càng thấp (giảm tối đa `closeCamo`).
     */
    closeRadius: 6,
    closeNotice: 0.45,
    closeCamo: 0.65,
    /** Dừng lại rà soát bao lâu tại mỗi điểm tuần (giây). */
    scanTime: [2.6, 5.2] as const,
    /** Dừng cách thân xác đáng ngờ chừng này để soi (m). */
    inspectDistance: 4.5,
    /** Không quay lại soi cùng một thân xác trong khoảng này (giây), trừ khi nó cử động. */
    inspectCooldown: 14,
    /** Vừa lại gần soi xong một thân xác thì chừng này giây sau mới quay lại (trừ khi đã rất ngờ). */
    revisitCooldown: 20,
    /** Cuối trận AI "liều" hơn: hệ số nhân tốc độ nghi ngờ khi hết giờ. */
    desperation: 1.7,
    /** Càng về cuối AI càng dám bắn theo linh cảm: ngưỡng nghi ngờ để khoá mục tiêu hạ dần từ 1 xuống mức này. */
    gutShotThreshold: 0.45,
    /** Tỉ lệ lượt đi tuần dành để lại gần soi thân xác đã thấy: tăng dần từ đầu tới cuối trận. */
    inspectChance: [0.5, 0.9] as const,
    /** Số nhịp (0.45 s) AI chịu nán lại khi tia ngắm chưa bám kịp mục tiêu đang chạy. */
    lockHolds: 2,
    /** Tỉ lệ đạn AI để dành cho nửa sau trận (nhân với phần thời gian còn lại). */
    ammoReserve: 0.5,
    skillByDifficulty: [0.72, 0.86, 1.0, 1.14, 1.28] as const,
  },

  /** AI Hider: dùng khi người chơi làm Seeker. */
  aiHider: {
    relocateInterval: [26, 48] as const,
    relocateChance: 0.55,
    relocateUnseenAngle: 0.16,
    /** Seeker ở gần hơn mức này và nhìn thấy mình thì không dám đổi chỗ (m). */
    relocateSafeDistance: 13,
    /** Seeker lại gần hơn mức này thì người thật hay liếc theo (m). */
    watchRadius: 9,
    flinchRadius: 13,
    flinchChance: 0.82,
    panicRadius: 7,
    panicChance: 0.6,
    nervousChance: 0.5,
    nervousCooldown: [5, 9] as const,
    glanceInterval: [6, 14] as const,
  },

  /** Thời lượng từng pha (giây). Hider cần nhiều thời gian chuẩn bị hơn Seeker phải chờ. */
  phases: {
    hider: { roleReveal: 3.6, prepare: 4, camouflage: 75, deploy: 40, observe: 8 },
    seeker: { roleReveal: 3.6, prepare: 4, camouflage: 5, deploy: 5, observe: 14 },
  },

  practice: {
    aiSkill: 0.62,
    timeScale: 1.6,
  },
} as const;

export type Balance = typeof BALANCE;

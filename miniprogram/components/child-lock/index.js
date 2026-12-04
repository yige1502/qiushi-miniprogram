const childLock = require("../../utils/child-lock");
const journalSync = require("../../utils/journal-sync");

const KEYS = [
  { value: "1", label: "1" },
  { value: "2", label: "2" },
  { value: "3", label: "3" },
  { value: "4", label: "4" },
  { value: "5", label: "5" },
  { value: "6", label: "6" },
  { value: "7", label: "7" },
  { value: "8", label: "8" },
  { value: "9", label: "9" },
  { value: "ghost", label: "", ghost: true },
  { value: "0", label: "0" },
  { value: "back", label: "⌫", type: "back" },
];

const STAGE_TEXT = {
  checking: { title: "正在确认这个小空间…", hint: "" },
  unlock: { title: "欢迎回来", hint: "输入 4 位数字，回到你的小空间。" },
  setNew: { title: "先留一把小钥匙", hint: "设一个 4 位数字，只有你知道。" },
  setConfirm: { title: "再确认一次", hint: "把刚才的数字再输一遍。" },
  changeCurrent: { title: "修改孩子视角 PIN", hint: "先输入现在的 4 位数字。" },
  changeNew: { title: "换一个新数字", hint: "输入新的 4 位数字。" },
  changeConfirm: { title: "再确认一次", hint: "把新的数字再输一遍。" },
  offline: { title: "还差一点网络", hint: "" },
  unavailable: { title: "这个小空间暂时打不开", hint: "" },
};

const INPUT_STAGES = ["unlock", "setNew", "setConfirm", "changeCurrent", "changeNew", "changeConfirm"];

Component({
  properties: {
    mode: { type: String, value: "auto" },
  },
  data: {
    stage: "checking",
    title: STAGE_TEXT.checking.title,
    hint: "",
    message: "",
    digits: "",
    dots: [0, 1, 2, 3],
    keys: KEYS,
    busy: false,
    showKeypad: false,
  },
  lifetimes: {
    attached() {
      this._active = true;
      this.start();
    },
    detached() {
      this._active = false;
      this.clearTimers();
    },
  },
  methods: {
    start() {
      this.clearTimers();
      this.startToken = (this.startToken || 0) + 1;
      const token = this.startToken;
      this.firstPin = "";
      this.newPin = "";
      this.changeCurrentPin = "";
      this.setData({ busy: false, digits: "", message: "" });
      this.setStage("checking");
      journalSync.ensureLockInfo()
        .then((info) => {
          if (!this._active || token !== this.startToken) return;
          if (this.properties.mode === "change") {
            if (!info.online) {
              this.showOffline("修改 PIN 需要联网，等网络稳定后再试。");
              return;
            }
            if (!info.hasPin) {
              this.setStage("unavailable");
              this.setData({ message: "还没有设置 PIN，先进入孩子视角设一个。" });
              return;
            }
            this.beginStage("changeCurrent");
            return;
          }
          if (info.hasPin) {
            this.beginStage("unlock");
            return;
          }
          if (info.online) {
            this.setStage("setNew");
            return;
          }
          this.showOffline("第一次设置 PIN 需要联网，等网络稳定后再试。");
        })
        .catch(() => {
          if (!this._active || token !== this.startToken) return;
          if (childLock.hasVerifier()) this.beginStage("unlock");
          else this.showOffline("第一次设置 PIN 需要联网，等网络稳定后再试。");
        });
    },

    beginStage(stage) {
      this.setStage(stage);
      const remaining = childLock.lockRemaining();
      if (remaining > 0) this.startLockCountdown(remaining);
    },

    setStage(stage) {
      const text = STAGE_TEXT[stage] || STAGE_TEXT.checking;
      this.setData({
        stage,
        title: text.title,
        hint: text.hint,
        message: "",
        digits: "",
        busy: false,
        showKeypad: INPUT_STAGES.includes(stage),
      });
    },

    showOffline(hint) {
      this.setData({
        stage: "offline",
        title: STAGE_TEXT.offline.title,
        hint,
        message: "",
        digits: "",
        showKeypad: false,
        busy: false,
      });
    },

    retry() {
      this.start();
    },

    onKey(event) {
      if (this.data.busy || !this.data.showKeypad) return;
      const key = event.currentTarget.dataset.key;
      if (key === "back") {
        if (this.data.digits.length) this.setData({ digits: this.data.digits.slice(0, -1) });
        return;
      }
      if (!/^\d$/.test(key)) return;
      const remaining = childLock.lockRemaining();
      if (remaining > 0) {
        this.startLockCountdown(remaining);
        return;
      }
      if (this.data.digits.length >= 4) return;
      const digits = this.data.digits + key;
      this.setData({ digits, message: "" });
      if (digits.length === 4) {
        this.submitTimer = setTimeout(() => this.handlePin(digits), 180);
      }
    },

    handlePin(pin) {
      if (this.data.busy || pin.length !== 4) return;
      const stage = this.data.stage;
      if (stage === "unlock") return this.handleUnlock(pin);
      if (stage === "setNew") {
        this.firstPin = pin;
        this.setStage("setConfirm");
        return;
      }
      if (stage === "setConfirm") return this.handleSetConfirm(pin);
      if (stage === "changeCurrent") return this.handleChangeCurrent(pin);
      if (stage === "changeNew") {
        this.newPin = pin;
        this.setStage("changeConfirm");
        return;
      }
      if (stage === "changeConfirm") return this.handleChangeConfirm(pin);
    },

    handleUnlock(pin) {
      const result = childLock.verify(pin);
      if (result.ok) {
        this.finish();
        return;
      }
      this.setData({ digits: "" });
      if (result.locked) {
        this.startLockCountdown(result.retryAfter);
        return;
      }
      this.setData({ message: "差一点，再试一次。" });
    },

    handleChangeCurrent(pin) {
      const result = childLock.verify(pin);
      if (result.ok) {
        this.changeCurrentPin = pin;
        this.setStage("changeNew");
        return;
      }
      this.setData({ digits: "" });
      if (result.locked) {
        this.startLockCountdown(result.retryAfter);
        return;
      }
      this.setData({ message: "差一点，再试一次。" });
    },

    handleSetConfirm(pin) {
      if (pin !== this.firstPin) {
        this.firstPin = "";
        this.setStage("setNew");
        this.setData({ message: "两次不一样，再设一次吧。" });
        return;
      }
      this.submit({ mode: "set", pin });
    },

    handleChangeConfirm(pin) {
      if (pin !== this.newPin) {
        this.newPin = "";
        this.setStage("changeNew");
        this.setData({ message: "两次不一样，再换一次吧。" });
        return;
      }
      this.submit({ mode: "change", currentPin: this.changeCurrentPin, pin });
    },

    submit(payload) {
      this.setData({ busy: true, digits: "", message: "正在保存…" });
      journalSync.setPin(payload)
        .then(() => {
          if (!this._active) return;
          this.setData({ busy: false });
          this.triggerEvent("success", { kind: payload.mode });
        })
        .catch((error) => {
          if (!this._active) return;
          const code = error && error.code;
          this.setData({ busy: false, digits: "" });
          if (code === "PIN_ALREADY_SET") {
            this.setStage("unlock");
            this.setData({ message: "这个空间已经有 PIN 了，请输入原来的数字。" });
            journalSync.ensureLockInfo().catch(() => {});
            return;
          }
          if (code === "PIN_MISMATCH") {
            this.setStage("changeCurrent");
            this.setData({ message: "原来的 PIN 好像变了，请用新的数字再试。" });
            journalSync.ensureLockInfo().catch(() => {});
            return;
          }
          if (code === "PIN_NOT_SET") {
            this.setStage("unavailable");
            this.setData({ message: "还没有设置 PIN，先进入孩子视角设一个。" });
            return;
          }
          if (code === "PIN_LOCKED") {
            this.startLockCountdown(childLock.lockRemaining() || 30);
            return;
          }
          if (code === "CALL_FAILED" || code === "NOT_READY" || code === "CLOUD_NOT_READY") {
            this.setData({ message: "刚才没有连上云端，还没有保存成功。等网络稳定后再试。" });
            return;
          }
          this.setData({ message: "刚才没有保存成功，再试一次。" });
        });
    },

    finish() {
      if (!this._active) return;
      this.clearTimers();
      this.setData({ busy: false });
      this.triggerEvent("success", { mode: this.properties.mode });
    },

    startLockCountdown(seconds) {
      this.clearLockTimer();
      let left = Math.max(1, Number(seconds) || 30);
      this.setData({ digits: "", message: `先歇一会儿，${left} 秒后再试。` });
      this.lockTimer = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          this.clearLockTimer();
          this.setData({ message: "" });
          return;
        }
        this.setData({ message: `先歇一会儿，${left} 秒后再试。` });
      }, 1000);
    },

    clearLockTimer() {
      if (this.lockTimer) {
        clearInterval(this.lockTimer);
        this.lockTimer = null;
      }
    },

    clearTimers() {
      if (this.submitTimer) {
        clearTimeout(this.submitTimer);
        this.submitTimer = null;
      }
      this.clearLockTimer();
    },

    onClose() {
      if (this.data.busy) return;
      this.triggerEvent("close");
    },

    onMaskTap() {
      if (this.data.busy) return;
      this.triggerEvent("close");
    },

    noop() {},
  },
});

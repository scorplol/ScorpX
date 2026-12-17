(() => {
  "use strict";

  const nativeText = new WeakMap();
  const patchedWindows = new WeakSet();
  const seed = ((Math.floor(Math.random() * 0x7fffffff) ^ 0x5bd1e995) >>> 0) || 1;

  const markNative = (fn, name) => {
    try {
      Object.defineProperty(fn, "name", { value: name, configurable: true });
    } catch (error) {
    }
    try {
      nativeText.set(fn, `function ${name}() { [native code] }`);
    } catch (error) {
    }
    return fn;
  };

  const protectGetter = (target, property, value) => {
    try {
      const current = Object.getOwnPropertyDescriptor(target, property);
      if (current && current.get && nativeText.has(current.get)) {
        return;
      }
      const getter = function () {
        return value;
      };
      markNative(getter, `get ${property}`);
      Object.defineProperty(target, property, {
        configurable: true,
        enumerable: current ? current.enumerable : false,
        get: getter
      });
    } catch (error) {
    }
  };

  const protectDynamicGetter = (target, property, compute) => {
    try {
      const current = Object.getOwnPropertyDescriptor(target, property);
      if (current && current.get && nativeText.has(current.get)) {
        return;
      }
      const getter = function () {
        return compute(this);
      };
      markNative(getter, `get ${property}`);
      Object.defineProperty(target, property, {
        configurable: true,
        enumerable: current ? current.enumerable : false,
        get: getter
      });
    } catch (error) {
    }
  };

  const protectMethod = (target, property, fn, name) => {
    try {
      const current = Object.getOwnPropertyDescriptor(target, property);
      markNative(fn, name || property);
      Object.defineProperty(target, property, {
        value: fn,
        writable: true,
        configurable: true,
        enumerable: current ? current.enumerable : true
      });
    } catch (error) {
    }
  };

  const blockProperty = (target, property) => {
    try {
      const current = Object.getOwnPropertyDescriptor(target, property);
      if (!current) {
        return;
      }
      if (current.get && nativeText.has(current.get)) {
        return;
      }
      const getter = markNative(function () {
        return null;
      }, `get ${property}`);
      const setter = markNative(function (value) {
      }, `set ${property}`);
      Object.defineProperty(target, property, {
        configurable: true,
        enumerable: current.enumerable,
        get: getter,
        set: setter
      });
    } catch (error) {
    }
  };

  const automationNames = [
    "__playwright",
    "__pw_manual",
    "__PW_inspect",
    "__selenium_unwrapped",
    "__selenium_evaluate",
    "__webdriver_evaluate",
    "__webdriver_unwrapped",
    "__driver_evaluate",
    "__driver_unwrapped",
    "_Selenium_IDE_Recorder",
    "_selenium",
    "calledSelenium",
    "_phantom",
    "__phantomas",
    "__nightmare",
    "domAutomation",
    "domAutomationController",
    "__puppeteer_evaluation_script__",
    "__lastWatirAlert",
    "__lastWatirConfirm",
    "__lastWatirPrompt",
    "__webdriver_script_fn",
    "__webdriver_script_func",
    "__webdriver_script_function",
    "__fxdriver_evaluate",
    "__fxdriver_unwrapped",
    "__fxdriver_inject",
    "webdriver",
    "__webdriverFunc",
    "__playwright__binding__"
  ];

  const automationPrefixes = [
    "cdc_",
    "$cdc_",
    "$wdc_",
    "__pw",
    "__selenium",
    "__webdriver",
    "__fxdriver",
    "__driver",
    "_phantom",
    "__nightmare",
    "__playwright",
    "__puppeteer",
    "__lastWatir",
    "domAutomation"
  ];

  const cleanWindow = (win) => {
    if (!win) {
      return;
    }
    for (const name of automationNames) {
      try {
        if (name in win) {
          delete win[name];
        }
      } catch (error) {
      }
    }
    let names = [];
    try {
      names = Object.getOwnPropertyNames(win);
    } catch (error) {
    }
    for (const name of names) {
      if (automationPrefixes.some((prefix) => name.startsWith(prefix))) {
        try {
          delete win[name];
        } catch (error) {
        }
      }
    }
    try {
      const root = win.document && win.document.documentElement;
      if (root && root.removeAttribute) {
        for (const attr of ["webdriver", "selenium", "driver", "automation"]) {
          if (root.hasAttribute && root.hasAttribute(attr)) {
            root.removeAttribute(attr);
          }
        }
      }
    } catch (error) {
    }
  };

  const nativeToString = Function.prototype.toString;
  try {
    const maskedToString = markNative(function toString() {
      try {
        const fake = nativeText.get(this);
        if (fake !== undefined) {
          return fake;
        }
      } catch (error) {
      }
      return nativeToString.call(this);
    }, "toString");
    Object.defineProperty(Function.prototype, "toString", {
      value: maskedToString,
      writable: true,
      configurable: true,
      enumerable: false
    });
  } catch (error) {
  }

  const patchFunctionToString = (win) => {
    const proto = win.Function && win.Function.prototype;
    if (!proto || typeof proto.toString !== "function") {
      return;
    }
    if (nativeText.has(proto.toString)) {
      return;
    }
    const realmNative = proto.toString;
    const masked = markNative(function toString() {
      try {
        const fake = nativeText.get(this);
        if (fake !== undefined) {
          return fake;
        }
      } catch (error) {
      }
      return realmNative.call(this);
    }, "toString");
    try {
      Object.defineProperty(proto, "toString", {
        value: masked,
        writable: true,
        configurable: true,
        enumerable: false
      });
    } catch (error) {
    }
  };

  const createArrayLike = (win, proto, entries, tag, methods, nameKey) => {
    const target = {};
    entries.forEach((entry, index) => {
      Object.defineProperty(target, index, {
        value: entry,
        enumerable: true,
        configurable: true
      });
    });
    Object.defineProperty(target, "length", {
      value: entries.length,
      enumerable: false,
      configurable: true
    });
    if (proto) {
      try {
        Object.setPrototypeOf(target, proto);
      } catch (error) {
      }
    }
    const iterator = markNative(function values() {
      let index = 0;
      const list = this;
      return {
        next() {
          if (index < list.length) {
            return { value: list[index++], done: false };
          }
          return { value: undefined, done: true };
        },
        [Symbol.iterator]() {
          return this;
        }
      };
    }, "values");
    return new Proxy(target, {
      get(t, property, receiver) {
        if (property === Symbol.toStringTag) {
          return tag;
        }
        if (property === Symbol.iterator) {
          return iterator;
        }
        if (Object.prototype.hasOwnProperty.call(methods, property)) {
          return methods[property];
        }
        if (typeof property === "string" && !(property in t)) {
          const match = entries.find((entry) => entry && entry[nameKey] === property);
          if (match) {
            return match;
          }
        }
        return Reflect.get(t, property, receiver);
      }
    });
  };

  const buildPlugins = (win) => {
    const PA = win.PluginArray ? win.PluginArray.prototype : null;
    const P = win.Plugin ? win.Plugin.prototype : null;
    const MA = win.MimeTypeArray ? win.MimeTypeArray.prototype : null;
    const M = win.MimeType ? win.MimeType.prototype : null;
    if (!PA || !P || !MA || !M) {
      return null;
    }

    const pluginSpecs = [
      {
        name: "PDF Viewer",
        filename: "internal-pdf-viewer",
        description: "Portable Document Format",
        mimes: [
          { type: "application/pdf", suffixes: "pdf", description: "Portable Document Format" },
          { type: "text/pdf", suffixes: "pdf", description: "Portable Document Format" }
        ]
      },
      {
        name: "Chrome PDF Viewer",
        filename: "internal-pdf-viewer",
        description: "Portable Document Format",
        mimes: [
          { type: "application/pdf", suffixes: "pdf", description: "Portable Document Format" },
          { type: "text/pdf", suffixes: "pdf", description: "Portable Document Format" }
        ]
      },
      {
        name: "Chromium PDF Viewer",
        filename: "internal-pdf-viewer",
        description: "Portable Document Format",
        mimes: [
          { type: "application/pdf", suffixes: "pdf", description: "Portable Document Format" },
          { type: "text/pdf", suffixes: "pdf", description: "Portable Document Format" }
        ]
      },
      {
        name: "Microsoft Edge PDF Viewer",
        filename: "internal-pdf-viewer",
        description: "Portable Document Format",
        mimes: [
          { type: "application/pdf", suffixes: "pdf", description: "Portable Document Format" },
          { type: "text/pdf", suffixes: "pdf", description: "Portable Document Format" }
        ]
      },
      {
        name: "WebKit built-in PDF",
        filename: "internal-pdf-viewer",
        description: "Portable Document Format",
        mimes: [
          { type: "application/pdf", suffixes: "pdf", description: "Portable Document Format" },
          { type: "text/pdf", suffixes: "pdf", description: "Portable Document Format" }
        ]
      }
    ];

    const createMimeType = (spec, plugin) => {
      const mime = M ? Object.create(M) : {};
      Object.defineProperties(mime, {
        type: { value: spec.type, enumerable: true, configurable: true },
        suffixes: { value: spec.suffixes, enumerable: true, configurable: true },
        description: { value: spec.description, enumerable: true, configurable: true },
        enabledPlugin: { value: plugin, enumerable: true, configurable: true }
      });
      return mime;
    };

    const pluginItem = markNative(function item(index) {
      const value = this[Number(index)];
      return value === undefined ? null : value;
    }, "item");

    const pluginNamedItem = markNative(function namedItem(name) {
      for (let i = 0; i < this.length; i += 1) {
        const plugin = this[i];
        if (plugin && plugin.name === name) {
          return plugin;
        }
      }
      return null;
    }, "namedItem");

    const pluginArrayItem = markNative(function item(index) {
      const value = this[Number(index)];
      return value === undefined ? null : value;
    }, "item");

    const pluginArrayNamedItem = markNative(function namedItem(name) {
      for (let i = 0; i < this.length; i += 1) {
        const plugin = this[i];
        if (plugin && plugin.name === name) {
          return plugin;
        }
      }
      return null;
    }, "namedItem");

    const refresh = markNative(function refresh() {
    }, "refresh");

    const mimeItem = markNative(function item(index) {
      const value = this[Number(index)];
      return value === undefined ? null : value;
    }, "item");

    const mimeNamedItem = markNative(function namedItem(name) {
      for (let i = 0; i < this.length; i += 1) {
        const mime = this[i];
        if (mime && mime.type === name) {
          return mime;
        }
      }
      return null;
    }, "namedItem");

    const plugins = [];
    const mimeMap = new Map();

    for (const spec of pluginSpecs) {
      const mimes = spec.mimes.map((mimeSpec) => createMimeType(mimeSpec, null));
      const methods = {
        item: pluginItem,
        namedItem: pluginNamedItem
      };
      const plugin = createArrayLike(win, P, mimes, "Plugin", methods, "type");
      for (const key of ["name", "filename", "description"]) {
        try {
          Object.defineProperty(plugin, key, {
            value: spec[key],
            enumerable: true,
            configurable: true
          });
        } catch (error) {
        }
      }
      for (const mime of mimes) {
        try {
          Object.defineProperty(mime, "enabledPlugin", {
            value: plugin,
            enumerable: true,
            configurable: true
          });
        } catch (error) {
        }
        if (!mimeMap.has(mime.type)) {
          mimeMap.set(mime.type, mime);
        }
      }
      plugins.push(plugin);
    }

    const pluginMethods = {
      item: pluginArrayItem,
      namedItem: pluginArrayNamedItem,
      refresh
    };
    const pluginArray = createArrayLike(win, PA, plugins, "PluginArray", pluginMethods, "name");

    const mimeMethods = {
      item: mimeItem,
      namedItem: mimeNamedItem
    };
    const mimeTypes = createArrayLike(win, MA, Array.from(mimeMap.values()), "MimeTypeArray", mimeMethods, "type");

    return {
      plugins: pluginArray,
      mimeTypes
    };
  };

  const patchNavigator = (win) => {
    const nav = win.navigator;
    if (!nav) {
      return;
    }
    const proto = win.Navigator ? win.Navigator.prototype : Object.getPrototypeOf(nav);
    if (!proto) {
      return;
    }
    protectGetter(proto, "webdriver", false);

    let language = "en-US";
    let languages = ["en-US", "en"];
    try {
      if (typeof nav.language === "string" && nav.language) {
        language = nav.language;
      }
      if (nav.languages && nav.languages.length) {
        languages = Array.from(nav.languages);
      }
    } catch (error) {
    }
    protectGetter(proto, "language", language);
    protectGetter(proto, "languages", Object.freeze(languages));
    protectGetter(proto, "platform", "Win32");
    protectGetter(proto, "vendor", "Google Inc.");
    protectGetter(proto, "vendorSub", "");
    protectGetter(proto, "productSub", "20030107");
    protectGetter(proto, "hardwareConcurrency", 8);
    protectGetter(proto, "deviceMemory", 8);
    protectGetter(proto, "maxTouchPoints", 0);
    protectGetter(proto, "pdfViewerEnabled", true);

    const plugins = buildPlugins(win);
    if (plugins) {
      protectGetter(proto, "plugins", plugins.plugins);
      protectGetter(proto, "mimeTypes", plugins.mimeTypes);
    }

    patchUAData(win, proto);
    patchConnection(win, proto);
    patchBattery(win, proto);
    patchMediaDevices(win);
    patchPermissions(win);
  };

  const patchUAData = (win, navProto) => {
    let major = "131";
    let full = "131.0.0.0";
    try {
      const ua = String(win.navigator.userAgent || "");
      const fullMatch = ua.match(/Chrome\/([\d.]+)/);
      const majorMatch = ua.match(/Chrome\/(\d+)/);
      if (majorMatch) {
        major = majorMatch[1];
      }
      if (fullMatch) {
        full = fullMatch[1];
      }
    } catch (error) {
    }

    const brands = [
      { brand: "Not A(Brand", version: "99" },
      { brand: "Google Chrome", version: major },
      { brand: "Chromium", version: major }
    ];
    const fullVersionList = [
      { brand: "Not A(Brand", version: "99.0.0.0" },
      { brand: "Google Chrome", version: full },
      { brand: "Chromium", version: full }
    ];
    const platform = "Windows";

    const highEntropy = (hints) => {
      const values = {
        brands,
        mobile: false,
        platform,
        architecture: "x86",
        bitness: "64",
        formFactors: ["Desktop"],
        fullVersionList,
        model: "",
        platformVersion: "15.0.0",
        uaFullVersion: full,
        wow64: false
      };
      const result = {
        brands,
        mobile: false,
        platform
      };
      if (Array.isArray(hints)) {
        for (const key of hints) {
          if (Object.prototype.hasOwnProperty.call(values, key)) {
            result[key] = values[key];
          }
        }
      }
      return result;
    };

    const proto = win.NavigatorUAData ? win.NavigatorUAData.prototype : null;
    if (proto) {
      protectGetter(proto, "brands", brands);
      protectGetter(proto, "mobile", false);
      protectGetter(proto, "platform", platform);
      protectMethod(proto, "getHighEntropyValues", function getHighEntropyValues(hints) {
        return Promise.resolve(highEntropy(hints));
      }, "getHighEntropyValues");
      protectMethod(proto, "toJSON", function toJSON() {
        return { brands, mobile: false, platform };
      }, "toJSON");
      return;
    }

    const EventTargetCtor = win.EventTarget || EventTarget;
    const data = new EventTargetCtor();
    Object.defineProperties(data, {
      brands: { value: brands, enumerable: true, configurable: true },
      mobile: { value: false, enumerable: true, configurable: true },
      platform: { value: platform, enumerable: true, configurable: true },
      getHighEntropyValues: {
        value: markNative(function getHighEntropyValues(hints) {
          return Promise.resolve(highEntropy(hints));
        }, "getHighEntropyValues"),
        enumerable: true,
        configurable: true,
        writable: true
      },
      toJSON: {
        value: markNative(function toJSON() {
          return { brands, mobile: false, platform };
        }, "toJSON"),
        enumerable: true,
        configurable: true,
        writable: true
      }
    });
    protectGetter(navProto, "userAgentData", data);
  };

  const patchConnection = (win, navProto) => {
    const proto = win.NetworkInformation ? win.NetworkInformation.prototype : null;
    if (proto) {
      protectGetter(proto, "effectiveType", "4g");
      protectGetter(proto, "rtt", 50);
      protectGetter(proto, "downlink", 10);
      protectGetter(proto, "saveData", false);
      protectGetter(proto, "type", "wifi");
      return;
    }
    const EventTargetCtor = win.EventTarget || EventTarget;
    const target = new EventTargetCtor();
    Object.defineProperties(target, {
      effectiveType: { value: "4g", enumerable: true, configurable: true },
      rtt: { value: 50, enumerable: true, configurable: true },
      downlink: { value: 10, enumerable: true, configurable: true },
      saveData: { value: false, enumerable: true, configurable: true },
      type: { value: "wifi", enumerable: true, configurable: true },
      onchange: { value: null, enumerable: true, configurable: true, writable: true }
    });
    protectGetter(navProto, "connection", target);
  };

  const patchBattery = (win, navProto) => {
    if (!Object.prototype.hasOwnProperty.call(navProto, "getBattery") && typeof navProto.getBattery !== "function") {
      return;
    }
    protectMethod(navProto, "getBattery", function getBattery() {
      const EventTargetCtor = win.EventTarget || EventTarget;
      const battery = new EventTargetCtor();
      Object.defineProperties(battery, {
        charging: { value: true, enumerable: true, configurable: true },
        chargingTime: { value: 0, enumerable: true, configurable: true },
        dischargingTime: { value: Infinity, enumerable: true, configurable: true },
        level: { value: 1, enumerable: true, configurable: true },
        onchargingchange: { value: null, enumerable: true, configurable: true, writable: true },
        onchargingtimechange: { value: null, enumerable: true, configurable: true, writable: true },
        ondischargingtimechange: { value: null, enumerable: true, configurable: true, writable: true },
        onlevelchange: { value: null, enumerable: true, configurable: true, writable: true }
      });
      return Promise.resolve(battery);
    }, "getBattery");
  };

  const patchMediaDevices = (win) => {
    const proto = win.MediaDevices ? win.MediaDevices.prototype : null;
    if (!proto || typeof proto.enumerateDevices !== "function") {
      return;
    }
    const original = proto.enumerateDevices;
    if (nativeText.has(original)) {
      return;
    }
    protectMethod(proto, "enumerateDevices", function enumerateDevices() {
      return original.call(this).then((devices) => {
        if (devices && devices.length) {
          return devices;
        }
        const defaults = [
          { deviceId: "default", kind: "audioinput", label: "", groupId: "default" },
          { deviceId: "default", kind: "audiooutput", label: "", groupId: "default" },
          { deviceId: "default", kind: "videoinput", label: "", groupId: "default" }
        ];
        return defaults.map((item) => {
          const device = {
            deviceId: item.deviceId,
            kind: item.kind,
            label: item.label,
            groupId: item.groupId
          };
          device.toJSON = markNative(function toJSON() {
            return {
              deviceId: this.deviceId,
              kind: this.kind,
              label: this.label,
              groupId: this.groupId
            };
          }, "toJSON");
          return device;
        });
      });
    }, "enumerateDevices");
  };

  const patchPermissions = (win) => {
    if (win.Notification) {
      protectGetter(win.Notification, "permission", "default");
    }
    const proto = win.Permissions ? win.Permissions.prototype : null;
    if (!proto || typeof proto.query !== "function") {
      return;
    }
    const original = proto.query;
    if (nativeText.has(original)) {
      return;
    }
    protectMethod(proto, "query", function query(parameters) {
      const name = parameters && parameters.name;
      if (name === "notifications") {
        const EventTargetCtor = win.EventTarget || EventTarget;
        const status = new EventTargetCtor();
        let state = "prompt";
        try {
          const permission = win.Notification ? win.Notification.permission : "default";
          if (permission === "granted") {
            state = "granted";
          } else if (permission === "denied") {
            state = "denied";
          }
        } catch (error) {
        }
        Object.defineProperties(status, {
          state: { value: state, enumerable: true, configurable: true },
          name: { value: "notifications", enumerable: true, configurable: true },
          onchange: { value: null, enumerable: true, configurable: true, writable: true }
        });
        return Promise.resolve(status);
      }
      return original.call(this, parameters);
    }, "query");
  };

  const patchScreen = (win) => {
    const proto = win.Screen ? win.Screen.prototype : null;
    if (proto) {
      protectDynamicGetter(proto, "availWidth", (receiver) => receiver.width);
      protectDynamicGetter(proto, "availHeight", (receiver) => Math.max(0, (Number(receiver.height) || 0) - 40));
      protectDynamicGetter(proto, "availLeft", () => 0);
      protectDynamicGetter(proto, "availTop", () => 0);
      protectGetter(proto, "colorDepth", 24);
      protectGetter(proto, "pixelDepth", 24);
    }
    const orientProto = win.ScreenOrientation ? win.ScreenOrientation.prototype : null;
    if (orientProto) {
      protectGetter(orientProto, "type", "landscape-primary");
      protectGetter(orientProto, "angle", 0);
    }
  };

  const patchWindow = (win) => {
    protectDynamicGetter(win, "outerWidth", (receiver) => Math.max(0, Number(receiver.innerWidth) || 0) + 16);
    protectDynamicGetter(win, "outerHeight", (receiver) => Math.max(0, Number(receiver.innerHeight) || 0) + 88);
    protectGetter(win, "screenX", 0);
    protectGetter(win, "screenY", 0);
    protectGetter(win, "screenLeft", 0);
    protectGetter(win, "screenTop", 0);
  };

  const patchChrome = (win) => {
    let chrome = win.chrome;
    if (!chrome || (typeof chrome !== "object" && typeof chrome !== "function")) {
      try {
        chrome = {};
        Object.defineProperty(win, "chrome", {
          value: chrome,
          writable: true,
          configurable: true,
          enumerable: true
        });
      } catch (error) {
        return;
      }
    }

    const origin = () => {
      try {
        return win.performance.timeOrigin;
      } catch (error) {
        return Date.now();
      }
    };
    const now = () => {
      try {
        return win.performance.now();
      } catch (error) {
        return 0;
      }
    };

    protectMethod(chrome, "loadTimes", function loadTimes() {
      const start = origin();
      return {
        requestTime: start / 1000,
        requestTimeUTC: new Date(start).toUTCString(),
        startLoadTime: start / 1000 + 0.05,
        commitLoadTime: start / 1000 + 0.12,
        finishDocumentLoadTime: start / 1000 + 0.3,
        finishLoadTime: start / 1000 + 0.6,
        firstPaintTime: start / 1000 + 0.35,
        firstPaintAfterLoadTime: 0,
        navigationType: "Other",
        wasFetchedViaSpdy: true,
        wasNpnNegotiated: true,
        npnNegotiatedProtocol: "h2",
        wasAlternateProtocolAvailable: false,
        connectionInfo: "h2"
      };
    }, "loadTimes");

    protectMethod(chrome, "csi", function csi() {
      const start = origin();
      const elapsed = now();
      return {
        startEpoch: Math.floor(start / 1000),
        onloadT: Math.floor(start + elapsed),
        pageT: elapsed,
        tran: 15
      };
    }, "csi");

    if (!chrome.app || typeof chrome.app !== "object") {
      try {
        chrome.app = {};
      } catch (error) {
      }
    }
    const app = chrome.app;
    if (app) {
      protectMethod(app, "getDetails", function getDetails() {
        return null;
      }, "getDetails");
      protectMethod(app, "getIsInstalled", function getIsInstalled() {
        return false;
      }, "getIsInstalled");
      protectMethod(app, "installState", function installState(callback) {
        if (typeof callback === "function") {
          callback("disabled");
        }
      }, "installState");
      protectMethod(app, "runningState", function runningState() {
        return "cannot_run";
      }, "runningState");
      protectGetter(app, "isInstalled", false);
      protectGetter(app, "InstallState", {
        DISABLED: "disabled",
        INSTALLED: "installed",
        NOT_INSTALLED: "not_installed"
      });
      protectGetter(app, "RunningState", {
        CANNOT_RUN: "cannot_run",
        READY_TO_RUN: "ready_to_run",
        RUNNING: "running"
      });
    }

    if (!chrome.runtime || typeof chrome.runtime !== "object") {
      try {
        chrome.runtime = {};
      } catch (error) {
      }
    }
    const runtime = chrome.runtime;
    if (runtime) {
      protectGetter(runtime, "OnInstalledReason", {
        CHROME_UPDATE: "chrome_update",
        INSTALL: "install",
        SHARED_MODULE_UPDATE: "shared_module_update",
        UPDATE: "update"
      });
      protectGetter(runtime, "PlatformArch", {
        ARM: "arm",
        ARM64: "arm64",
        MIPS: "mips",
        MIPS64: "mips64",
        X86_32: "x86-32",
        X86_64: "x86-64"
      });
      protectGetter(runtime, "PlatformNaclArch", {
        ARM: "arm",
        MIPS: "mips",
        MIPS64: "mips64",
        X86_32: "x86-32",
        X86_64: "x86-64"
      });
      protectGetter(runtime, "PlatformOs", {
        ANDROID: "android",
        CROS: "cros",
        LINUX: "linux",
        MAC: "mac",
        OPENBSD: "openbsd",
        WIN: "win"
      });
      protectGetter(runtime, "RequestUpdateCheckStatus", {
        NO_UPDATE: "no_update",
        THROTTLED: "throttled",
        UPDATE_AVAILABLE: "update_available"
      });

      protectMethod(runtime, "connect", function connect() {
        const EventTargetCtor = win.EventTarget || EventTarget;
        const onMessage = new EventTargetCtor();
        const onDisconnect = new EventTargetCtor();
        try {
          Object.defineProperty(onMessage, "onmessage", {
            value: null,
            writable: true,
            enumerable: true,
            configurable: true
          });
          Object.defineProperty(onDisconnect, "ondisconnect", {
            value: null,
            writable: true,
            enumerable: true,
            configurable: true
          });
        } catch (error) {
        }
        return {
          name: "",
          onMessage,
          onDisconnect,
          postMessage: markNative(function postMessage() {
          }, "postMessage"),
          disconnect: markNative(function disconnect() {
          }, "disconnect")
        };
      }, "connect");

      protectMethod(runtime, "sendMessage", function sendMessage() {
      }, "sendMessage");
    }
  };

  const patchVisibility = (win) => {
    const docProto = win.Document ? win.Document.prototype : null;
    if (docProto) {
      protectGetter(docProto, "hidden", false);
      protectGetter(docProto, "visibilityState", "visible");
      protectGetter(docProto, "webkitHidden", false);
      protectGetter(docProto, "webkitVisibilityState", "visible");
      protectGetter(docProto, "mozHidden", false);
      protectGetter(docProto, "mozVisibilityState", "visible");
      protectGetter(docProto, "msHidden", false);
      protectGetter(docProto, "msVisibilityState", "visible");
      protectGetter(docProto, "webkitIsFullScreen", false);
      protectGetter(docProto, "wasDiscarded", false);
      protectGetter(docProto, "prerendering", false);
      protectMethod(docProto, "hasFocus", function hasFocus() {
        return true;
      }, "hasFocus");
      for (const prop of ["onvisibilitychange", "onwebkitvisibilitychange", "onmozvisibilitychange", "onmsvisibilitychange", "onfreeze", "onresume", "onpagehide"]) {
        blockProperty(docProto, prop);
      }
    }

    const EventProto = win.Event ? win.Event.prototype : null;
    if (EventProto) {
      protectGetter(EventProto, "isTrusted", true);
    }

    const tabEvents = [
      "visibilitychange",
      "webkitvisibilitychange",
      "mozvisibilitychange",
      "msvisibilitychange",
      "freeze",
      "resume",
      "pagehide",
      "blur"
    ];
    const leaveEvents = ["mouseout", "mouseleave", "pointerout", "pointerleave"];
    const isTabTarget = (target) => {
      try {
        return target === win || target === win.document || target === win.document.documentElement;
      } catch (error) {
        return false;
      }
    };
    const stopEvent = (event) => {
      try {
        if (leaveEvents.includes(event.type)) {
          if (event.relatedTarget) {
            return;
          }
          event.stopImmediatePropagation();
          return;
        }
        if (isTabTarget(event.target)) {
          event.stopImmediatePropagation();
        }
      } catch (error) {
      }
    };
    const options = { capture: true, passive: true };
    for (const type of [...tabEvents, ...leaveEvents]) {
      try {
        win.addEventListener(type, stopEvent, options);
      } catch (error) {
      }
      try {
        if (win.document) {
          win.document.addEventListener(type, stopEvent, options);
        }
      } catch (error) {
      }
    }
  };

  const WEBGL_VENDOR = "Google Inc. (Intel)";
  const WEBGL_RENDERER = "ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)";

  const patchWebGL = (win) => {
    const protos = [
      win.WebGLRenderingContext && win.WebGLRenderingContext.prototype,
      win.WebGL2RenderingContext && win.WebGL2RenderingContext.prototype
    ].filter(Boolean);
    for (const proto of protos) {
      const originalGetParameter = proto.getParameter;
      if (typeof originalGetParameter === "function" && !nativeText.has(originalGetParameter)) {
        protectMethod(proto, "getParameter", function getParameter(parameter) {
          if (parameter === 37445) {
            return WEBGL_VENDOR;
          }
          if (parameter === 37446) {
            return WEBGL_RENDERER;
          }
          return originalGetParameter.call(this, parameter);
        }, "getParameter");
      }

      const originalGetExtension = proto.getExtension;
      if (typeof originalGetExtension === "function" && !nativeText.has(originalGetExtension)) {
        protectMethod(proto, "getExtension", function getExtension(name) {
          const result = originalGetExtension.call(this, name);
          if (String(name).toLowerCase() === "webgl_debug_renderer_info") {
            return {
              UNMASKED_VENDOR_WEBGL: 37445,
              UNMASKED_RENDERER_WEBGL: 37446
            };
          }
          return result;
        }, "getExtension");
      }

      const originalGetSupportedExtensions = proto.getSupportedExtensions;
      if (typeof originalGetSupportedExtensions === "function" && !nativeText.has(originalGetSupportedExtensions)) {
        protectMethod(proto, "getSupportedExtensions", function getSupportedExtensions() {
          const list = originalGetSupportedExtensions.call(this);
          return Array.isArray(list) ? list.filter((ext) => !/debug_shaders/i.test(ext)) : list;
        }, "getSupportedExtensions");
      }
    }
  };

  const applyCanvasNoise = (data, startX, startY, width, height) => {
    if (!data || !width || !height) {
      return;
    }
    for (let y = 0; y < height; y += 1) {
      const row = y + startY;
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4;
        if (data[index + 3] === 0) {
          continue;
        }
        const column = x + startX;
        const hash = (Math.imul(column + 1, 374761393) + Math.imul(row + 1, 668265263) + seed) >>> 0;
        const delta = (hash % 3) - 1;
        if (delta === 0) {
          continue;
        }
        const value = data[index] + delta;
        data[index] = value < 0 ? 0 : (value > 255 ? 255 : value);
      }
    }
  };

  const patchCanvas = (win) => {
    const ctxProto = win.CanvasRenderingContext2D ? win.CanvasRenderingContext2D.prototype : null;
    if (!ctxProto) {
      return;
    }
    const originalGetImageData = ctxProto.getImageData;
    if (typeof originalGetImageData !== "function" || nativeText.has(originalGetImageData)) {
      return;
    }
    protectMethod(ctxProto, "getImageData", function getImageData(sx, sy, sw, sh, settings) {
      const result = originalGetImageData.call(this, sx, sy, sw, sh, settings);
      try {
        applyCanvasNoise(result.data, Math.round(Number(sx) || 0), Math.round(Number(sy) || 0), result.width, result.height);
      } catch (error) {
      }
      return result;
    }, "getImageData");
  };

  const patchAudio = (win) => {
    const proto = win.AnalyserNode ? win.AnalyserNode.prototype : null;
    if (!proto) {
      return;
    }
    const bind = (name, mutate) => {
      const original = proto[name];
      if (typeof original !== "function" || nativeText.has(original)) {
        return;
      }
      protectMethod(proto, name, function (array) {
        original.call(this, array);
        try {
          mutate(array);
        } catch (error) {
        }
      }, name);
    };

    bind("getFloatFrequencyData", (array) => {
      for (let i = 0; i < array.length; i += 11) {
        const hash = (Math.imul(i + 1, 2654435761) ^ seed) >>> 0;
        array[i] += (((hash % 19) - 9) * 1e-5);
      }
    });
    bind("getByteFrequencyData", (array) => {
      for (let i = 0; i < array.length; i += 11) {
        const hash = (Math.imul(i + 1, 2654435761) ^ seed) >>> 0;
        const delta = (hash % 3) - 1;
        const value = array[i] + delta;
        array[i] = value < 0 ? 0 : (value > 255 ? 255 : value);
      }
    });
    bind("getFloatTimeDomainData", (array) => {
      for (let i = 0; i < array.length; i += 13) {
        const hash = (Math.imul(i + 1, 2654435761) ^ seed) >>> 0;
        array[i] += (((hash % 19) - 9) * 1e-6);
      }
    });
    bind("getByteTimeDomainData", (array) => {
      for (let i = 0; i < array.length; i += 13) {
        const hash = (Math.imul(i + 1, 2654435761) ^ seed) >>> 0;
        const delta = (hash % 3) - 1;
        const value = array[i] + delta;
        array[i] = value < 0 ? 0 : (value > 255 ? 255 : value);
      }
    });
  };

  const commonFonts = [
    "Arial",
    "Arial Black",
    "Calibri",
    "Cambria",
    "Candara",
    "Comic Sans MS",
    "Consolas",
    "Constantia",
    "Corbel",
    "Courier New",
    "Ebrima",
    "Franklin Gothic Medium",
    "Gabriola",
    "Gadugi",
    "Georgia",
    "Impact",
    "Ink Free",
    "Javanese Text",
    "Leelawadee UI",
    "Lucida Console",
    "Malgun Gothic",
    "Microsoft Himalaya",
    "Microsoft JhengHei",
    "Microsoft New Tai Lue",
    "Microsoft PhagsPa",
    "Microsoft Sans Serif",
    "Microsoft Tai Le",
    "Microsoft YaHei",
    "Mongolian Baiti",
    "MS Gothic",
    "MV Boli",
    "Myanmar Text",
    "Nirmala UI",
    "Palatino Linotype",
    "Segoe MDL2 Assets",
    "Segoe Print",
    "Segoe Script",
    "Segoe UI",
    "SimSun",
    "Sitka",
    "Sylfaen",
    "Symbol",
    "Tahoma",
    "Times New Roman",
    "Trebuchet MS",
    "Verdana",
    "Webdings",
    "Wingdings",
    "Yu Gothic"
  ];

  const patchFonts = (win) => {
    const proto = win.FontFaceSet ? win.FontFaceSet.prototype : null;
    if (!proto || typeof proto.check !== "function") {
      return;
    }
    const original = proto.check;
    if (nativeText.has(original)) {
      return;
    }
    protectMethod(proto, "check", function check(font, text) {
      try {
        const value = String(font).toLowerCase();
        for (const name of commonFonts) {
          if (value.includes(name.toLowerCase())) {
            return true;
          }
        }
      } catch (error) {
      }
      return original.call(this, font, text);
    }, "check");
  };

  const patchIframes = (win) => {
    const proto = win.HTMLIFrameElement ? win.HTMLIFrameElement.prototype : null;
    if (!proto) {
      return;
    }
    const desc = Object.getOwnPropertyDescriptor(proto, "contentWindow");
    if (desc && typeof desc.get === "function" && !nativeText.has(desc.get)) {
      const original = desc.get;
      const getter = markNative(function contentWindow() {
        const frameWindow = original.call(this);
        try {
          if (frameWindow) {
            hardenWindow(frameWindow);
          }
        } catch (error) {
        }
        return frameWindow;
      }, "get contentWindow");
      try {
        Object.defineProperty(proto, "contentWindow", {
          configurable: true,
          enumerable: desc.enumerable,
          get: getter
        });
      } catch (error) {
      }
    }

    const docDesc = Object.getOwnPropertyDescriptor(proto, "contentDocument");
    if (docDesc && typeof docDesc.get === "function" && !nativeText.has(docDesc.get)) {
      const original = docDesc.get;
      const getter = markNative(function contentDocument() {
        const doc = original.call(this);
        try {
          if (doc && doc.defaultView) {
            hardenWindow(doc.defaultView);
          }
        } catch (error) {
        }
        return doc;
      }, "get contentDocument");
      try {
        Object.defineProperty(proto, "contentDocument", {
          configurable: true,
          enumerable: docDesc.enumerable,
          get: getter
        });
      } catch (error) {
      }
    }
  };

  const hardenWindow = (win) => {
    if (!win || patchedWindows.has(win)) {
      return;
    }
    try {
      if (!win.navigator || !win.Function) {
        return;
      }
    } catch (error) {
      return;
    }
    patchedWindows.add(win);
    const steps = [
      patchFunctionToString,
      patchNavigator,
      patchScreen,
      patchWindow,
      patchChrome,
      patchVisibility,
      patchWebGL,
      patchCanvas,
      patchAudio,
      patchFonts,
      patchIframes
    ];
    for (const step of steps) {
      try {
        step(win);
      } catch (error) {
      }
    }
    try {
      cleanWindow(win);
    } catch (error) {
    }
  };

  const hardenFrames = (win, depth = 0) => {
    if (!win || depth > 10) {
      return;
    }
    try {
      hardenWindow(win);
    } catch (error) {
    }
    try {
      const length = win.frames ? win.frames.length : 0;
      for (let i = 0; i < length; i += 1) {
        hardenFrames(win.frames[i], depth + 1);
      }
    } catch (error) {
    }
  };

  const cleanFrames = (win, depth = 0) => {
    if (!win || depth > 10) {
      return;
    }
    try {
      cleanWindow(win);
    } catch (error) {
    }
    try {
      const length = win.frames ? win.frames.length : 0;
      for (let i = 0; i < length; i += 1) {
        cleanFrames(win.frames[i], depth + 1);
      }
    } catch (error) {
    }
  };

  hardenWindow(window);
  hardenFrames(window);

  try {
    window.addEventListener("DOMContentLoaded", () => {
      hardenFrames(window);
    }, true);
  } catch (error) {
  }

  const tick = () => {
    try {
      hardenFrames(window);
    } catch (error) {
    }
    try {
      cleanFrames(window);
    } catch (error) {
    }
  };
  try {
    window.setInterval(tick, 1500);
  } catch (error) {
  }
})();
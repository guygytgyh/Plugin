(function () {
  var React = vendetta.metro.common.React;
  var RN = vendetta.metro.common.ReactNative;
  var storage = vendetta.plugin.storage;
  var timer = null;

  function send(activity) {
    var id = (storage.appId || "").trim();
    if (activity && id) activity.application_id = id;
    vendetta.metro.common.FluxDispatcher.dispatch({
      type: "LOCAL_ACTIVITY_UPDATE",
      activity: activity,
      pid: 1608,
      socketId: "CustomRPC"
    });
  }

  function parse(text) {
    var out = [];
    (text || "").split("\n").forEach(function (row) {
      var m = row.match(/^\s*\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
      if (m && m[3].trim()) {
        out.push({ at: (Number(m[1]) * 60 + Number(m[2])) * 1000, text: m[3].trim().slice(0, 128) });
      }
    });
    return out.sort(function (a, b) { return a.at - b.at; });
  }

  function stop() {
    if (timer !== null) clearInterval(timer);
    timer = null;
    send(null);
  }

  function start(title, text) {
    stop();
    var list = parse(text);
    if (!list.length) return 0;
    var began = Date.now();
    var shown = -1;
    var lastSent = 0;
    var end = list[list.length - 1].at + 15000;
    timer = setInterval(function () {
      var now = Date.now();
      var t = now - began + (Number(storage.offset) || 0) * 1000;
      if (t > end) return stop();
      var i = -1;
      while (i + 1 < list.length && list[i + 1].at <= t) i++;
      // at most one update every 4 seconds
      if (i < 0 || i === shown || now - lastSent < 4000) return;
      shown = i;
      lastSent = now;
      send({ name: title || "Music", type: 2, details: list[i].text, timestamps: { start: began }, flags: 1 });
    }, 500);
    return list.length;
  }

  function loop(title, text) {
    stop();
    var list = (text || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
    if (!list.length) return 0;
    var began = Date.now();
    var i = 0;
    function next() {
      send({ name: title || "Music", type: 2, details: list[i++ % list.length].slice(0, 128), timestamps: { start: began }, flags: 1 });
    }
    next();
    timer = setInterval(next, Math.max(5, Number(storage.speed) || 30) * 1000);
    return list.length;
  }

  function report() {
    var lines = ["v8", "ID entered: " + ((storage.appId || "").trim() ? "yes" : "NO")];
    ["LocalActivityStore", "SelfPresenceStore"].forEach(function (storeName) {
      try {
        var found = vendetta.metro.findByStoreName(storeName).getActivities() || [];
        lines.push(storeName + ": " + (found.map(function (a) { return a.name; }).join(", ") || "empty"));
      } catch (e) {
        lines.push(storeName + " error: " + e);
      }
    });
    return lines.join("\n");
  }

  function Settings() {
    var h = React.createElement;
    var titleState = React.useState(storage.title || "Too Little, Too Late");
    var textState = React.useState(storage.lrc || "");
    var noteState = React.useState("");
    var idState = React.useState(storage.appId || "");
    var loopState = React.useState(storage.loop || "");
    var speedState = React.useState(storage.speed || "5");
    if (!storage.speed) storage.speed = "5";
    var inputStyle = { color: "#fff", backgroundColor: "#222", borderRadius: 8, padding: 10, marginBottom: 16 };

    function button(label, color, onPress) {
      return h(RN.TouchableOpacity, {
        style: { backgroundColor: color, borderRadius: 8, padding: 14, alignItems: "center", marginBottom: 12 },
        onPress: onPress
      }, h(RN.Text, { style: { color: "#fff" } }, label));
    }

    function nudge(step) {
      storage.offset = (Number(storage.offset) || 0) + step;
      noteState[1]("Shift: " + storage.offset + " seconds");
    }

    return h(RN.ScrollView, { style: { padding: 16 } },
      h(RN.Text, { style: { color: "#fff", marginBottom: 12 } }, noteState[0]),
      h(RN.Text, { style: { color: "#fff", marginBottom: 6 } }, "Application ID (from the Developer Portal)"),
      h(RN.TextInput, { value: idState[0], keyboardType: "numeric", style: inputStyle,
        onChangeText: function (text) { idState[1](text); storage.appId = text; } }),
      button("Test status now", "#248046", function () {
        stop();
        try {
          send({ name: "Test", type: 0, details: "It works", timestamps: { start: Date.now() }, flags: 1 });
        } catch (e) {
          noteState[1]("v8 send error: " + e);
          return;
        }
        noteState[1]("Checking...");
        setTimeout(function () { noteState[1](report()); }, 1500);
      }),
      h(RN.Text, { style: { color: "#fff", marginBottom: 6 } }, "Seconds per frame (5 or more)"),
      h(RN.TextInput, { value: speedState[0], keyboardType: "numeric", style: inputStyle,
        onChangeText: function (text) { speedState[1](text); storage.speed = text; } }),
      h(RN.Text, { style: { color: "#fff", marginBottom: 6 } }, "Loop: one frame per line"),
      h(RN.TextInput, { value: loopState[0], multiline: true, style: inputStyle,
        onChangeText: function (text) { loopState[1](text); storage.loop = text; } }),
      button("Start loop", "#248046", function () {
        var count = loop(titleState[0], loopState[0]);
        noteState[1](count ? "Looping " + count + " phrases" : "Type at least one phrase");
      }),
      h(RN.Text, { style: { color: "#fff", marginBottom: 6 } }, "Song title"),
      h(RN.TextInput, { value: titleState[0], onChangeText: titleState[1], style: inputStyle }),
      h(RN.Text, { style: { color: "#fff", marginBottom: 6 } }, "Paste timed lines, like [0:12.50]text"),
      h(RN.TextInput, { value: textState[0], onChangeText: textState[1], multiline: true, style: inputStyle }),
      button("Start (press as the song starts)", "#5865F2", function () {
        storage.title = titleState[0];
        storage.lrc = textState[0];
        var count = start(titleState[0], textState[0]);
        noteState[1](count ? "Running: " + count + " lines" : "No timed lines found");
      }),
      button("Stop", "#DA373C", function () {
        stop();
        noteState[1]("Stopped");
      }),
      button("Lines are late: +1 second", "#4E5058", function () { nudge(1); }),
      button("Lines are early: -1 second", "#4E5058", function () { nudge(-1); })
    );
  }

  return { onLoad: function () {}, onUnload: stop, settings: Settings };
})()

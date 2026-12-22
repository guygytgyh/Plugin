(function () {
  // EDIT THESE
  var NAME = "Minecraft";
  var DETAILS = "Playing survival";
  var STATE = "Overworld";
  var APP_ID = ""; // leave empty, no app needed

  function send(activity) {
    vendetta.metro.common.FluxDispatcher.dispatch({
      type: "LOCAL_ACTIVITY_UPDATE",
      activity: activity,
      pid: 1608,
      socketId: "CustomRPC"
    });
  }

  return {
    onLoad: function () {
      var activity = {
        name: NAME,
        type: 0,
        details: DETAILS,
        state: STATE,
        timestamps: { start: Date.now() },
        flags: 1
      };
      if (APP_ID) activity.application_id = APP_ID;
      send(activity);
    },
    onUnload: function () {
      send(null);
    }
  };
})()

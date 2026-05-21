(function () {
  // Hook a.click
  const oldClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    const href = this.href || '';
    if (href.startsWith('data:image')) {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'base64_image',
        data: href
      }));
      return;
    }
    oldClick.apply(this, arguments);
  };
})();
true;

window.jsBridge = {
  postMessage: (eventName, eventParams) => {
    console.log(eventName, eventParams);
    var p = JSON.parse(eventParams);
    var data = JSON.stringify({
      'event': eventName,
      params: p
    });
    alert(data);
    window.ReactNativeWebView.postMessage(data)
  },
  getDeviceId: () => {
    alert('getDeviceId:' + window.xxxDeviceId);
    return window.xxxDeviceId;
  },
  getAppsFlyerUID: () => {
    alert('getAppsFlyerUID:' + window.xxappUID);
    return window.xxappUID;
  },
}
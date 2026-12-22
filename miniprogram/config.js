// transport 为 cloud 时走微信云托管；改为 lan 时用下面的局域网地址做真机调试。
module.exports = {
  transport: "cloud",
  cloudEnv: "prod-d5g5f7f7c06fd2f89",
  cloudService: "tarot-api",
  // 云托管的 HTTPS 地址需要加入小程序的 request 合法域名，流式订阅和音乐下载使用 wx.request。
  streamBaseUrl: "https://tarot-api-365896-12-1561261656.sh.run.tcloudbase.com",
  baseUrl: "http://192.168.3.29:8000",
}

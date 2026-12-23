// transport 为 cloud 时走微信云托管；改为 lan 时用下面的局域网地址做真机调试。
module.exports = {
  transport: "cloud",
  cloudEnv: "prod-d5g5f7f7c06fd2f89",
  cloudService: "tarot-api",
  // 云托管默认用内部长轮询。仅当已配置合法的公网 HTTPS 域名时，才可改用 sse。
  cloudJobTransport: "poll",
  streamBaseUrl: "https://tarot-api-365896-12-1561261656.sh.run.tcloudbase.com",
  baseUrl: "http://192.168.3.29:8000",
}

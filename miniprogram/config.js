// transport 为 cloud 时走微信云托管；改为 lan 时用下面的局域网地址做真机调试。
module.exports = {
  transport: "cloud",
  cloudEnv: "prod-d5g5f7f7c06fd2f89",
  cloudService: "tarot-api",
  baseUrl: "http://192.168.3.29:8000",
}

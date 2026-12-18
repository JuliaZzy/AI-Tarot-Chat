<script>
import api from './platform/api'
import { baseUrl } from './platform/config'
import sealFont from './utils/seal-font'
import music from './utils/music'
// #ifdef H5
import { Capacitor } from '@capacitor/core'
import { App as NativeApp } from '@capacitor/app'
// #endif

export default {
  globalData: { baseUrl, ritual: null, readingView: null },
  onLaunch() {
    if (uni.loadFontFace) uni.loadFontFace({ global: true, family: sealFont.family, source: sealFont.source, fail() {} })
    api.login().catch((error) => api.fail(error.message))
    music.start()
    // #ifdef H5
    if (Capacitor.isNativePlatform()) {
      NativeApp.addListener('backButton', () => {
        if (getCurrentPages().length > 1) uni.navigateBack()
        else uni.showModal({ title: '退出应用', content: '确定退出吗？', success: (res) => { if (res.confirm) NativeApp.exitApp() } })
      })
    }
    // #endif
  },
  onShow() {
    music.start()
  },
}
</script>

<style>
@import './shared.wxss';
/* #ifdef H5 */
html, body { background: #0f1413; }
uni-page-body { max-width: 480px; margin: 0 auto; min-height: 100vh; }
.bar, .dock, .mask, .sheet-mask, .veil, .wait.cover { max-width: 480px; margin-left: auto; margin-right: auto; }
/* #endif */
</style>

<template>
  <div class="teach-page">
    <div class="page-head">
      <h3>教学栏目</h3>
      <p class="desc">精选单片机入门与实战视频，跟着学就能上手。</p>
    </div>

    <el-tabs v-model="activeTab" class="series-tabs">
      <el-tab-pane v-for="(s, si) in series" :key="si" :label="s.name" :name="String(si)">
        <p class="series-desc">{{ s.desc }}</p>
        <el-row :gutter="20">
          <el-col :xs="24" :md="12" v-for="(v, i) in s.videos" :key="i">
            <el-card shadow="hover" class="video-card">
              <div class="player">
                <iframe
                  :src="'//player.bilibili.com/player.html?bvid=' + v.bvid + '&page=1'"
                  scrolling="no" border="0" frameborder="no" framespacing="0"
                  allowfullscreen="true" class="iframe">
                </iframe>
              </div>
              <div class="video-body">
                <div class="video-title">{{ v.title }}</div>
              </div>
            </el-card>
          </el-col>
        </el-row>
      </el-tab-pane>
    </el-tabs>

    <el-alert type="info" :closable="false" class="tip">
      <template #title>视频怎么换成自己的</template>
      编辑 <code>src/views/TeachView.vue</code> 里的 <code>series</code> 数组，
      把每项的 <code>bvid</code> 换成你的 B 站视频 BV 号即可（在 B 站视频地址里，形如 BV1xx411c7mD）。
    </el-alert>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const activeTab = ref('0')

const series = [
  {
    name: '【售后教程】毕设常见问题速查',
    desc: '软件安装、工程打开、外设校准、app 连接等售后常见问题，遇到卡点先看这里。',
    videos: [
      { title: '【毕设教程】巴法云云平台小程序app使用连接教程', bvid: 'BV1kRWX6UELn' },
      { title: '【毕设教程】AD格式电路图打开方式 AltiumDesigner', bvid: 'BV1k9WX6JEkA' },
      { title: '【毕设教程】Android Studio 项目如何打开运行', bvid: 'BV1K1WX6dEHK' },
      { title: '【毕设教程】Arduino 如何添加第三方运行库编译', bvid: 'BV1K1WX6dErM' },
      { title: '【毕设教程】JQ8900/6500 如何更换下载音频', bvid: 'BV12yWX6xEv1' },
      { title: '【毕设教程】K210 摄像头颜色校准如何校准阈值', bvid: 'BV1myWX6xENp' },
      { title: '【毕设教程】PH 传感器校准操作演示', bvid: 'BV11UWX69ECu' },
      { title: '【毕设教程】单片机的 Keil 程序如何运行和打开', bvid: 'BV11mWX6WE85' },
      { title: '【毕设教程】LabVIEW 电脑上位机如何打开项目代码运行', bvid: 'BV1BAW96VEfL' },
      { title: '【毕设教程】LabVIEW2018 软件安装破解教程', bvid: 'BV1iTW966EYp' },
      { title: '【毕设教程】电脑 QT 上位机如何打开、运行项目代码', bvid: 'BV1iTW966Ets' },
      { title: '【毕设教程】GSM 短信模块如何插卡教程注意事项', bvid: 'BV1oKW963EQH' },
      { title: '【毕设教程】Proteus 仿真常见报错问题和解决方案', bvid: 'BV1qKW963EeL' },
      { title: '【毕设教程】嘉立创专业版如何打开电路图', bvid: 'BV1HoWX6EE4v' },
      { title: '【毕设教程】浏览器已阻止不安全的内容、教你解决', bvid: 'BV1FcW961EEH' },
      { title: '【毕设教程】WIFI 手机 app 通用教程—TCP 助手', bvid: 'BV1zcW96yEkW' },
      { title: '【毕设教程】蓝牙手机 app 通用教程—蓝牙调试助手', bvid: 'BV1fcW96yEeP' },
      { title: '【毕设教程】树莓派 4B 如何通过电脑显示查看画面', bvid: 'BV16FW96LEgv' },
      { title: '【毕设教程】寻迹小车的红外传感器如何调节灵敏度', bvid: 'BV16FW96jEiw' },
      { title: '【毕设教程】嘉立创 EDA 标准版电路图打开方式', bvid: 'BV1woWX6EEt5' }
    ]
  },
  {
    name: '【51智能小车】从0开始手把手做小车',
    desc: '从组装到代码，手把手教你做巡线、避障、蓝牙 / WiFi 遥控小车。',
    videos: [
      { title: '【开源】从组装到代码 | 手把手教你制作智能小车', bvid: 'BV15iJCzjEPY' },
      { title: '【51智能小车】0基础做小车 | 巡线小车硬件原理介绍', bvid: 'BV1RisHzeEqH' },
      { title: '0基础做小车 | 巡线小车硬件接线部分', bvid: 'BV1pr1CBVEX3' },
      { title: '【开源】51智能小车 | 巡线小车代码讲解1', bvid: 'BV1cc18BPEhL' },
      { title: '【开源】51智能小车 | 巡线小车代码讲解2', bvid: 'BV1LM1UBGEuB' },
      { title: '【开源】51智能小车 | 红外避障小车原理讲解', bvid: 'BV1mmCtBKEQ3' },
      { title: '【开源】51智能小车 | 红外避障小车硬件组装教程', bvid: 'BV1RAC1BFEZP' },
      { title: '【开源】51智能小车 | 红外避障小车代码讲解', bvid: 'BV1dLCQBLEVR' },
      { title: '【开源】51智能小车 | 超声波避障小车组装教程', bvid: 'BV1xvyABwEyx' },
      { title: '【开源】51智能小车 | 超声波传感器避障小车原理', bvid: 'BV11YUjByE1k' },
      { title: '【开源】51智能小车 | 超声波避障代码分析', bvid: 'BV1F7UsBZE1m' },
      { title: '【开源】51智能小车 | 蓝牙遥控小车组装教程', bvid: 'BV1bDU6BnEjX' },
      { title: '【开源】51智能小车 | 蓝牙遥控小车代码讲解', bvid: 'BV1ACU8BjEQx' },
      { title: '【开源】51智能小车 | 蓝牙遥控小车代码讲解2', bvid: 'BV1CKSBBiEwd' },
      { title: '【开源】51智能小车 | wifi遥控小车组装教程', bvid: 'BV1jES4BfETC' },
      { title: '【开源】51智能小车 | wifi遥控小车硬件原理+固件烧录', bvid: 'BV1H92HBUEvw' },
      { title: '【开源】51智能小车 | ESP8266固件烧录教程2', bvid: 'BV1yUmtBgEeP' }
    ]
  },
  {
    name: '【51单片机】零基础学51｜手把手带你入门！',
    desc: '零基础学 51 单片机，从入门到 Keil 新建工程、程序烧录。',
    videos: [
      { title: '【51单片机】零基础学51｜手把手带你入门！', bvid: 'BV1nHYNzJEfK' },
      { title: '【51单片机】零基础学51｜手把手带你入门！02', bvid: 'BV1fsYNzjEMs' },
      { title: '【51单片机】零基础学51｜手把手带你入门！03', bvid: 'BV1LSYPz3ESM' },
      { title: '【51单片机】零基础学51｜手把手带你入门！04', bvid: 'BV18jH8zzEni' },
      { title: '【51单片机】零基础学51｜Keil如何新建工程', bvid: 'BV13dkDBKEAr' },
      { title: '【51单片机】零基础学51｜51单片机如何烧录程序', bvid: 'BV1s3kkBPE83' }
    ]
  },
  {
    name: '【单片机入门】0基础学C语言｜手把手带你入门',
    desc: '0 基础学 C 语言，为单片机编程打下扎实基础。',
    videos: [
      { title: '【51单片机】零基础学C语言 | 手把手带你入门！01', bvid: 'BV1jSp6zDE61' },
      { title: '【51单片机】0基础学C语言 | 手把手带你入门！02', bvid: 'BV1VCpCzpELC' },
      { title: '【51单片机】0基础学C语言 | 手把手带你入门！03', bvid: 'BV1PNpvzjEwE' },
      { title: '【51单片机】0基础学C语言 | 手把手带你入门！04', bvid: 'BV1NUnszJEBe' },
      { title: '【51单片机】0基础学C语言 | 手把手带你入门！05', bvid: 'BV1ZX4WzEELY' },
      { title: '【51单片机】0基础学C语言 | 手把手带你入门！06', bvid: 'BV1JQsoz3E45' },
      { title: '【51单片机】0基础学C语言 | 手把手带你入门！07', bvid: 'BV1M31HBsEJj' }
    ]
  }
]
</script>

<style scoped>
.teach-page { max-width: 1000px; margin: 0 auto; }
.page-head { margin-bottom: 20px; }
.page-head h3 { margin: 0 0 6px; font-size: 20px; }
.desc { color: #909399; font-size: 13px; margin: 0; }

.series-tabs { margin-top: 4px; }
.series-desc { color: #909399; font-size: 13px; margin: 0 0 14px; }

.video-card { margin-bottom: 16px; }
.player { position: relative; width: 100%; aspect-ratio: 16 / 9; background: #000; border-radius: 4px; overflow: hidden; }
.iframe { width: 100%; height: 100%; border: none; }
.video-body { padding: 10px 4px 4px; }
.video-title { font-weight: 600; font-size: 14px; line-height: 1.5; }
.tip { margin-top: 8px; }
</style>

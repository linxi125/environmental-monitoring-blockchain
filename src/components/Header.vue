<template>
  <div class="header">
    <img src="../assets/header.png" alt="" />
    <h3>基于区块链技术的环境监测数据共享系统</h3>
    <el-menu :default-active="$route.path" class="el-menu-demo" mode="horizontal" router>
      <el-menu-item index="/">可视化上传</el-menu-item>
      <el-menu-item index="/data">数据列表</el-menu-item>
      <el-menu-item index="/request">请求列表</el-menu-item>
      <el-menu-item index="/trace">溯源列表</el-menu-item>
    </el-menu>
    <el-button type="success" round icon="el-icon-link" @click="openExplorer" style="margin-left: 200px;">
      区块链浏览器</el-button>
    <el-button type="success" round icon="el-icon-link" @click="openWebUI" style="margin-left: 50px;">
      IPFS WebUI</el-button>
    <h4>当前身份：{{ $org.current }}</h4>
    <div style="margin-top: 17px;">
      <select v-model="$org.current" @change="handleOrgChange">
        <option value="org1">Org1</option>
        <option value="org2">Org2</option>
      </select>
    </div>
  </div>
</template>

<script>
export default {
  data() {
    return {
    };
  },
  methods: {
    openExplorer() {
      window.open("http://localhost:8081", "_blank");
    },
    openWebUI() {
      window.open("http://localhost:5001/webui", "_blank");
    },
    handleOrgChange(e) {
      this.$org.setCurrent(e.target.value)
      window.location.reload()
    }
  },
};
</script>
<style lang="scss">
.header {
  display: flex;
  position: relative;
  z-index: 1000;
  width: 100%;
  height: 60px;
  background-color: rgba(255, 255, 255, 0);

  .h {
    margin-top: 28px;
    margin-right: 1.7%;
    width: 0px;
    height: 0px;
    border: 5px solid transparent;
    border-top-color: rgb(17, 16, 16);
  }

  img {
    margin-left: 1%;
  }

  h3 {
    margin-left: 1%;
    line-height: 60px;
  }

  h4 {
    margin-left: auto;
    margin-right: 0.8%;
    line-height: 60px;
  }

  .el-menu.el-menu--horizontal {
    border-bottom: none;
  }

  .el-menu--horizontal>.el-menu-item.is-active {
    color: #fff !important;
    background-color: rgb(33, 150, 243) !important;
    border: none !important;
  }

  .el-menu-demo {
    margin-left: 1%;

    .el-menu-item {
      color: #333;
      font-size: 16px;
      height: 60px;
      line-height: 60px;
    }

    .el-submenu__title {
      color: #333 !important;
      font-size: 16px;
    }
  }
}
</style>

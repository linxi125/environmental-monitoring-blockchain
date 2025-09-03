<template>
  <div class="leftTree">
    <img v-show="!drawer" class="rightImg" src="../assets/right.png" @click="drawer = !drawer" alt="展开图层" />
    <el-drawer :wrapperClosable="false" :modal="false" title="监测数据" :visible.sync="drawer" direction="ltr">
      <el-tree :data="fileList" node-key="path" @node-click="handleFileClick">
        <span slot-scope="{ node }">
          <i class="el-icon-document"></i>
          {{ node.label }}
        </span>
      </el-tree>
    </el-drawer>
  </div>
</template>

<script>
import { create } from "ipfs-http-client";
const ipfs = create({ host: "localhost", port: "5001", protocol: "http" });
import shp from "shpjs";
import GeoJSON from "ol/format/GeoJSON";
import VectorSource from "ol/source/Vector";

export default {
  data() {
    return {
      drawer: true,
      fileList: [],
    };
  },
  async mounted() {
    await this.loadFiles();
  },
  methods: {
    async loadFiles() {
      try {
        const files = [];
        for await (const file of ipfs.files.ls("/")) {
          const originalName = file.name;
          const dotIndex = originalName.lastIndexOf('.');
          const label = dotIndex !== -1
            ? originalName.substring(0, dotIndex)
            : originalName;
          files.push({
            label: label,
            path: `/${originalName}`,
            cid: file.cid.toString()
          });
        }
        this.fileList = files;
      } catch (error) {
        console.error("文件加载失败:", error);
      }
    },

    async handleFileClick(node) {
      try {
        const arrayBuffer = await this.getIPFSFile(node.path);
        const geojson = node.path.endsWith('.zip')
          ? await shp(arrayBuffer)
          : JSON.parse(new TextDecoder().decode(arrayBuffer));
        this.createMapLayer(geojson);
      } catch (error) {
        this.$message.error(`加载失败: ${error.message}`);
      }
    },

    async getIPFSFile(path) {
      const chunks = [];
      for await (const chunk of ipfs.files.read(path)) {
        chunks.push(chunk);
      }
      const totalLength = chunks.reduce((sum, c) => sum + c.length, 0);
      const buffer = new Uint8Array(totalLength);
      let offset = 0;
      chunks.forEach(c => {
        buffer.set(c, offset);
        offset += c.length;
      });

      return buffer.buffer;
    },

    createMapLayer(geojson) {
      const source = new VectorSource({
        features: new GeoJSON().readFeatures(geojson, {
          featureProjection: "EPSG:4326"
        })
      });
      this.$vectorLayer.setSource(source);
      this.$map.getView().fit(source.getExtent(), { padding: [80, 80, 80, 80] });
    }
  }
};
</script>

<style lang="scss">
.el-drawer__wrapper {
  width: 14% !important;
  top: 10% !important;
  height: 60% !important;
  left: 1% !important;
}

.el-drawer {
  width: 100% !important;
}

.rightImg {
  position: absolute;
  width: 50px;
  height: 60px;
  top: 35%;
  left: 1%;
  z-index: 99;
  cursor: pointer;
}

// 适配地图控件样式
.el-tree {
  background: rgba(255, 255, 255, 0.9);

  .el-tree-node__content:hover {
    background-color: #f5f7fa;
  }

  .el-checkbox__inner {
    background-color: rgba(255, 255, 255, 0.8);
  }
}
</style>
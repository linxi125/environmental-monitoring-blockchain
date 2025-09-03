<template>
  <div>
    <LeftTree />
    <el-card class="addEvent">
      <div slot="header" class="clearfix">
        <span>数据添加</span>
      </div>
      <div>
        <el-input size="small" v-model="fileId" placeholder="请设置文件唯一ID值"></el-input>
      </div>
      <div style="margin-top: 10px;">
        <input type="file" @change="handleFileUpload" accept=".zip,.json,.csv" />
        <el-button type="primary" size="small" @click="uploadSelectedFile">上传到 IPFS</el-button>
      </div>
    </el-card>
    <div id="map">
      <div id="mouse-position"></div>
    </div>
  </div>
</template>

<script>
import Vue from "vue";
import axios from "axios";
import { create } from "ipfs-http-client";
const ipfs = create({ host: "localhost", port: "5001", protocol: "http" });
import { encode } from 'ngeohash';
import Map from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import XYZ from 'ol/source/XYZ';
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import { defaults as defaultControls } from 'ol/control';
import MousePosition from 'ol/control/MousePosition';
import { createStringXY } from 'ol/coordinate';
import "ol/ol.css";
import shp from "shpjs";
import GeoJSON from "ol/format/GeoJSON";
import LeftTree from '../components/LeftTree.vue'
import { Point, GeometryCollection } from 'ol/geom';
import Feature from 'ol/Feature';

export default {
  components: {
    LeftTree
  },
  data() {
    return {
      cid: "",
      fileId: "",
      selectedFile: null,
      geohashData: [],
      map: null,
      vectorLayer: new VectorLayer({
        source: new VectorSource()
      })
    };
  },
  mounted() {
    this.initMap();
  },
  methods: {
    initMap() {
      const gaodeMapLayer = new TileLayer({
        source: new XYZ({
          url: "http://wprd01.is.autonavi.com/appmaptile?lang=zh_cn&size=1&style=7&x={x}&y={y}&z={z}",
          wrapX: false,
        }),
      });
      // 创建地图实例
      this.map = new Map({
        target: "map",
        layers: [gaodeMapLayer, this.vectorLayer],
        view: new View({
          projection: "EPSG:4326",
          center: [116.39, 39.91],
          zoom: 10
        }),
        controls: defaultControls().extend([
          new MousePosition({
            coordinateFormat: createStringXY(2),
            projection: "EPSG:4326",
            className: "custom-mouse-position",
            target: document.getElementById("mouse-position"),
            undefinedHTML: "&nbsp"
          }),
        ])
      });
      Vue.prototype.$map = this.map;
      Vue.prototype.$vectorLayer = this.vectorLayer;
    },
    getFeatureCenter(feature) {
      try {
        const geom = feature.getGeometry();
        return geom.getType() === 'Point' ?
          geom.getCoordinates() :
          geom.getExtent().slice(0, 2);
      } catch (e) {
        console.warn('坐标获取失败', feature);
        return null;
      }
    },
    processGeoJsonData(geojson) {
      this.geohashData = [];
      // 使用OpenLayers官方解析方式
      const features = new GeoJSON().readFeatures(geojson, {
        featureProjection: 'EPSG:4326'
      });
      features.forEach(feature => {
        const coords = this.getFeatureCenter(feature);
        if (!coords) return;
        const hash = encode(coords[1], coords[0], 6);
        this.geohashData.push(hash);
        feature.set('geohash', hash);
      });
      return features; // 返回OpenLayers要素集合
    },
    handleFileUpload(event) {
      const file = event.target.files[0];
      if (!file) return;
      this.selectedFile = file;
      const fileType = file.name.split('.').pop().toLowerCase();
      if (fileType === "json" || fileType === "geojson") {
        const reader = new FileReader();
        reader.onload = (e) => {
          const rawData = JSON.parse(e.target.result);
          const features = this.processGeoJsonData(rawData);
          console.log(this.geohashData);
          const vectorSource = new VectorSource({
            features: features
          });
          this.vectorLayer.setSource(vectorSource);
          const extent = vectorSource.getExtent();
          this.map.getView().fit(extent, { padding: [80, 80, 80, 80] });
        };
        reader.readAsText(file);
      } else if (fileType === "zip") {
        const reader = new FileReader();
        reader.onload = async (e) => {
          const rawData = await shp(e.target.result);
          const features = this.processGeoJsonData(rawData);
          console.log(this.geohashData);
          const vectorSource = new VectorSource({
            features: features
          });
          this.vectorLayer.setSource(vectorSource);
          const extent = vectorSource.getExtent();
          this.map.getView().fit(extent, { padding: [80, 80, 80, 80] });
        };
        reader.readAsArrayBuffer(file);
      } else if (fileType === 'csv') {
        const reader = new FileReader();
        reader.onload = async (e) => {
          const response = await fetch('站点列表.csv');
          const csvText = await response.text();
          const lines = csvText.split('\n');
          const header = lines[0].split(',');
          const features = lines.slice(1).map(line => {
            const row = line.split(',');
            const long = row[3];
            const lat = row[4];
            console.log(long,lat);
            return new Feature({
              geometry: new Point([long, lat]),
              properties: {}
            });
          });
          const chinaGeoJson = await fetch('中华人民共和国.json').then(r => r.json());
          const chinaFeatures = new GeoJSON().readFeatures(chinaGeoJson);
          const filteredFeatures = features.filter(csvFeature => {
            const coord = csvFeature.getGeometry().getCoordinates();
            return chinaFeatures.some(chinaFeature => {
              return chinaFeature.getGeometry().intersectsCoordinate(coord);
            });
          });
          this.geohashData = [];
          filteredFeatures.forEach(feature => {
            const coords = this.getFeatureCenter(feature);
            if (!coords) return;
            const hash = encode(coords[1], coords[0], 6);
            this.geohashData.push(hash);
          });
          const vectorSource = new VectorSource({ features: filteredFeatures });
          this.vectorLayer.setSource(vectorSource);
          this.map.getView().fit(vectorSource.getExtent(), { padding: [180, 180, 180, 180] });
        };
        reader.readAsText(file);
      } else {
        this.$message.error('不支持的文件格式');
      }
    },
    dmsToDecimal(degrees, minutes, seconds) {
      return Number(degrees) +
        Number(minutes) / 60 +
        Number(seconds) / 3600;
    },
    async uploadSelectedFile() {
      if (!this.selectedFile) {
        this.$message.error('没有选择文件。');
        return;
      }
      if (!this.fileId) {
        this.$message.error('请输入文件ID');
        return;
      }
      try {
        const added = await ipfs.add(this.selectedFile);
        this.cid = added.path;
        const create = { id: this.fileId, filename: this.selectedFile.name, ipfscid: this.cid, geohash: this.geohashData, org: this.$org.current };
        const response = await axios.post("http://localhost:3000/create", create);
        console.log(JSON.parse(response.data.result));
        const sourcePath = `/ipfs/${this.cid}`; // IPFS 路径（如 /ipfs/QmXXX）
        const destPath = `/${this.selectedFile.name}`; // MFS 目标路径（绝对路径）
        await ipfs.files.cp(sourcePath, destPath);
        this.$message({ message: '文件上传成功', type: 'success' });
        this.selectedFile = null;
        this.fileId = "";
      } catch (err) {
        this.$message.error('上传失败，请检查 IPFS 节点连接。');
      }
    },
  }
};
</script>

<style lang="scss">
.addEvent {
  position: absolute;
  right: 4%;
  top: 10vh;
  z-index: 999;
}

.upload-container {
  padding: 20px;
  border: 1px solid #ddd;
  border-radius: 8px;
  text-align: center;
  width: 300px;
  margin: auto;
}

#map {
  width: 100vw;
  height: 100vh;

  .ol-zoom {
    top: 5rem;
    left: auto;
    right: 0.5rem;
  }

  .custom-mouse-position {
    z-index: 999;
    left: 50%;
    transform: translateX(-50%);
    position: fixed;
    bottom: 4px;
    color: red;
    font-size: 16px;
    font-family: "微软雅黑";
  }

  .ol-control {
    padding: 0;
  }
}
</style>
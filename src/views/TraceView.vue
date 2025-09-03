<template>
  <div class="trace-container">
    <div class="section">
      <div class="upload-group">
        <input type="file" @change="handleFile" accept=".zip,.json,.csv" />
        <el-button type="primary" @click="traceByFile" size="small">开始扫描</el-button>
      </div>
      <h3 class="section-title">文件溯源记录</h3>
      <el-table :data="fileHistoryData" style="width: 100%" empty-text="请先上传溯源文件" max-height="400px">
        <el-table-column prop="txId" label="交易ID">
          <template slot-scope="{ row }">
            <el-tooltip effect="dark" :content="row.txId" placement="top">
              <span class="tx-id">{{ row.txId | truncateId }}</span>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="交易时间">
          <template slot-scope="{ row }">{{ formatTimestamp(row.timestamp) }}</template>
        </el-table-column>
        <el-table-column label="交易人">
          <template slot-scope="{ row }">{{ row.creator }}</template>
        </el-table-column>
        <el-table-column label="文件信息">
          <template slot-scope="{ row }">
            <div v-if="row.details" class="detail-container">
              <div v-for="(value, key) in row.details" :key="key" class="detail-item">
                <span class="detail-label">{{ key }}:</span>
                <el-tooltip effect="dark" :content="JSON.stringify(value)" placement="top" v-if="Array.isArray(value)">
                  <span class="detail-value">{{ value | truncateArray }}</span>
                </el-tooltip>
                <span v-else class="detail-value">{{ value }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="是否删除" width="100px">
          <template slot-scope="{ row }">
            <el-tag :type="row.delete ? 'danger' : 'success'" size="small" effect="dark">
              {{ row.delete ? '是' : '否' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="完整溯源" width="100px">
          <template slot-scope="{ row }">
            <el-button type="primary" size="small" @click="traceById(row.details.ID)">查看</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div class="section">
      <div class="search-group">
        <el-input v-model="traceId" placeholder="请输入要溯源的ID号" size="small" style="width: 300px; margin-right: 15px"
          clearable @keyup.enter.native="trace"></el-input>
        <el-button type="primary" @click="trace" size="small" :disabled="!traceId">开始溯源</el-button>
      </div>
      <h3 class="section-title">ID溯源记录</h3>
      <el-table :data="historyData" style="width: 100%" empty-text="暂无溯源记录" max-height="600px">
        <el-table-column prop="txId" label="交易ID">
          <template slot-scope="{ row }">
            <el-tooltip effect="dark" :content="row.txId" placement="top">
              <span class="tx-id">{{ row.txId | truncateId }}</span>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="时间">
          <template slot-scope="{ row }">
            {{ formatTimestamp(row.timestamp) }}
          </template>
        </el-table-column>
        <el-table-column label="操作类型">
          <template slot-scope="{ row }">
            <el-tag :type="getTagType(row.operation)" size="small" effect="dark">
              {{ operationMap[row.operation] || row.operation }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="详细信息">
          <template slot-scope="{ row }">
            <div v-if="row.details" class="detail-container">
              <div v-for="(value, key) in row.details" :key="key" class="detail-item">
                <span class="detail-label">{{ key }}:</span>
                <el-tooltip effect="dark" :content="JSON.stringify(value)" placement="top" v-if="Array.isArray(value)">
                  <span class="detail-value">{{ value | truncateArray }}</span>
                </el-tooltip>
                <span v-else class="detail-value">{{ value }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script>
import axios from "axios";
export default {
  filters: {
    truncateId(value) {
      return value ? `${value.substring(0, 12)}...${value.slice(-6)}` : '';
    },
    truncateArray(value) {
      if (!Array.isArray(value)) return value;
      const maxShow = 2; // 头尾各显示的数量
      if (value.length <= maxShow * 2) return JSON.stringify(value);
      const head = value.slice(0, maxShow);
      const tail = value.slice(-1);
      return JSON.stringify([...head, "......", ...tail]);
    }
  },
  data() {
    return {
      fileHistoryData: [],
      traceId: "",
      historyData: [],
      operationMap: {
        CREATE: '创建',
        DOWNLOAD: '下载',
        ACCESS: '访问',
        DELETE: '删除'
      }
    };
  },
  methods: {
    formatTimestamp(timestamp) {
      let milliseconds = 0;
      if (typeof timestamp === 'object') {
        milliseconds = timestamp.seconds * 1000 + Math.floor(timestamp.nanos / 1e6);
      } else if (typeof timestamp === 'string') {
        return new Date(timestamp).toLocaleString();
      }
      return new Date(milliseconds).toLocaleString();
    },
    formatNumberTimestamp(timestamp) {
      if (typeof timestamp === 'number' && timestamp > 0) {
        return new Date(timestamp).toLocaleString();
      }
      return '';
    },
    getTagType(operation) {
      const typeMap = {
        CREATE: 'success',
        DOWNLOAD: 'warning',
        DELETE: 'danger',
        ACCESS: 'info'
      };
      return typeMap[operation] || 'info';
    },
    getOperationType(item) {
      if (item.isDelete) return 'DELETE';
      const hasDownload = Number(item.value.DownloadTime) > 0 ||
        (item.value.LastDownloader && item.value.LastDownloader.trim() !== '');
      if (hasDownload) return 'DOWNLOAD';
      const isCreate = item.value.UploadTime !== '' &&
        item.value.DownloadTime === '' &&
        item.value.AllowedOrgs.length === 1;
      const hasAccess = item.value.AllowedOrgs.length > 1 ||
        (!isCreate && !hasDownload);
      return isCreate ? 'CREATE' : 'ACCESS';
    },
    parseDetails(value) {
      const fieldMap = {
        Filename: '文件名称',
        IPFScid: 'IPFS CID',
        GeoHash: 'GeoHash',
        Uploader: '上传者',
        UploadTime: '上传时间',
        LastDownloader: '最近下载者',
        DownloadTime: '下载时间',
        AllowedOrgs: '授权组织'
      };
      const orderedKeys = ['ID', 'Filename', 'IPFScid', 'Geohash', 'Uploader', 'UploadTime', 'LastDownloader', 'DownloadTime', 'AllowedOrgs'];
      const details = {};
      orderedKeys.forEach(key => {
        if (value.hasOwnProperty(key)) {
          const displayKey = fieldMap[key] || key;
          let displayValue = value[key];
          if (key === 'UploadTime' || key === 'DownloadTime') {
            displayValue = displayValue === 0 ? '' : this.formatNumberTimestamp(displayValue);
          }
          details[displayKey] = displayValue;
        }
      });
      return details;
    },
    handleFile(event) {
      const file = event.target.files[0];
      if (!file) return;
      this.selectedFile = file;
    },
    async traceByFile() {
      if (!this.selectedFile) {
        this.$message.error('没有选择文件。');
        return;
      }
      try {
        const reader = new FileReader();
        reader.onload = async (e) => {
          const qwq = await fetch('站点列表.csv');
          const csvText = await qwq.text();
          const lines = csvText.split('\n');
          const headers = lines[0].split(',').map(h => h.trim());
          console.log(headers);
          const watermarkIndex = headers.indexOf('watermark');
          if (watermarkIndex === -1) {
            this.$message.error('没有找到本系统数字水印，溯源失败');
            return;
          }
          const firstDataLine = lines[1].split(',').map(cell => cell.trim());
          const txId = firstDataLine[watermarkIndex];
          console.log(txId);
          const file = { txId: txId, org: this.$org.current };
          const response = await axios.post("http://localhost:3000/file", file);
          const rawData = response.data.message;
          this.fileHistoryData = [{
            txId: rawData.txId,
            timestamp: rawData.timestamp,
            creator: rawData.creatorMSP,
            operation: rawData.delete,
            details: this.parseDetails(JSON.parse(rawData.details))
          }];
          console.log(this.fileHistoryData);
        };
        reader.readAsText(this.selectedFile);
      } catch (error) {
        this.$message.error(`溯源失败: ${error}`);
        this.fileHistoryData = [];
      }
    },
    async traceById(id) {
      this.traceId = id;
      this.trace();
    },
    async trace() {
      try {
        const trace = { id: this.traceId, org: this.$org.current };
        const response = await axios.post("http://localhost:3000/trace", trace);
        const rawData = JSON.parse(response.data.message);
        this.historyData = rawData.map(item => ({
          txId: item.txId,
          timestamp: item.timestamp,
          operation: this.getOperationType(item),
          details: this.parseDetails(item.value)
        }));
        console.log(this.historyData);
      } catch (error) {
        this.$message.error(`溯源失败: ${error.message}`);
        this.historyData = [];
      }
    }
  }
};
</script>

<style scoped>
.trace-container {
  padding: 20px;
  overflow: scroll;
  height: 90vh;
}

.section {
  margin-bottom: 20px;
  padding: 20px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.upload-group {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
}

.file-info {
  display: flex;
  align-items: center;
  color: #606266;
}

.file-info i {
  margin-right: 8px;
  color: #67C23A;
}

.search-group {
  display: flex;
  align-items: center;
  margin-bottom: 24px;
}

.section-title {
  color: #409EFF;
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid #EBEEF5;
}

.tx-id {
  font-family: monospace;
  color: #606266;
  cursor: pointer;
}

.detail-container {
  padding: 8px 0;
}

.detail-item {
  display: flex;
  align-items: baseline;
  margin: 6px 0;
  line-height: 1.5;
}

.detail-label {
  font-weight: 500;
  color: #303133;
  min-width: 100px;
  margin-right: 12px;
}

.detail-value {
  color: #606266;
  flex: 1;
  word-break: break-word;
}

.el-table::v-deep th {
  background-color: #f8f9fa !important;
  font-weight: 600;
}

.el-table::v-deep .el-tag {
  border-radius: 12px;
  padding: 0 10px;
}
</style>
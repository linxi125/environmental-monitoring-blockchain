<template>
  <div class="data-container">
    <div class="section">
      <div class="button-group">
        <el-button type="primary" @click="load" size="small">刷新</el-button>
      </div>

      <h3 class="section-title">数据列表</h3>
      <el-table :data="assets" style="width: 100%">
        <el-table-column prop="ID" label="ID"></el-table-column>
        <el-table-column prop="Filename" label="文件名称"></el-table-column>
        <el-table-column prop="Uploader" label="上传者"></el-table-column>
        <el-table-column prop="UploadTime" label="上传时间">
          <template slot-scope="{ row }">
            {{ formatTimestamp(row.UploadTime) }}
          </template>
        </el-table-column>
        <el-table-column prop="LastDownloader" label="最近下载者"></el-table-column>
        <el-table-column prop="DownloadTime" label="下载时间">
          <template slot-scope="{ row }">
            {{ formatTimestamp(row.DownloadTime) }}
          </template>
        </el-table-column>
        <el-table-column label="操作">
          <template slot-scope="scope">
            <!-- 如果用户角色是需求者 -->
            <el-button v-if="userRole !== scope.row.Uploader && !scope.row.AllowedOrgs.includes(userRole)" type="info"
              size="small" @click="requestAccess(scope.row)">申请访问</el-button>
            <!-- 如果用户是权限者 -->
            <el-button v-if="scope.row.AllowedOrgs.includes(userRole)" type="primary" size="small"
              @click="downloadRequests(scope.row)">下载数据</el-button>
            <!-- 如果用户是上传者 -->
            <el-button v-if="userRole === scope.row.Uploader" type="danger" size="small"
              @click="del(scope.row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-dialog title="下载资源" :visible.sync="downloadDialogVisible" width="500px">
        <div v-if="selectedAsset">
          <el-form>
            <el-form-item label="IPFS CID">
              <pre class="cid-text">{{ selectedAsset.IPFScid }}</pre>
            </el-form-item>
          </el-form>
          <div class="dialog-footer" style="text-align: right; margin-top: 20px;">
            <el-button @click="downloadDialogVisible = false">取消</el-button>
            <el-button type="primary" @click="handleDownload">开始下载</el-button>
          </div>
        </div>
      </el-dialog>
    </div>
  </div>
</template>

<script>
import { create } from "ipfs-http-client";
const ipfs = create({ host: "localhost", port: "5001", protocol: "http" });
import axios from "axios";

export default {
  data() {
    return {
      userRole: `Org${this.$org.current.slice(3)}MSP`,
      assets: [],
      selectedAsset: null,
      downloadDialogVisible: false,
    };
  },
  methods: {
    // 时间格式化
    formatTimestamp(timestamp) {
      if (timestamp == "") {
        return ""
      } else {
        return new Date(timestamp).toLocaleString();
      }
    },
    async init() {
      try {
        const init = { org: this.$org.current };
        await axios.post("http://localhost:3000/init", init);
        this.$message.success(`请求 ${RequestID} 已批准`);
      } catch (error) {
        console.error(`******** FAILED to run the application: ${error}`);
      }
    },
    async load() {
      try {
        const query = { org: this.$org.current };
        const response = await axios.post("http://localhost:3000/query", query);
        console.log(JSON.parse(response.data.result));
        this.assets = JSON.parse(response.data.result).map(
          (item) => item
        );
      } catch (error) {
        console.error(`******** FAILED to run the application: ${error}`);
      }
    },
    async del(row) {
      try {
        const del = { id: row.ID, org: this.$org.current };
        console.log(del);
        await axios.post("http://localhost:3000/del", del);
        const index = this.assets.findIndex((item) => item.ID === row.ID);
        if (index !== -1) {
          this.assets.splice(index, 1);
        }
        this.$message.success(`${row.ID} 已删除`);
      } catch (error) {
        console.error(`******** FAILED to run the application: ${error}`);
      }
    },
    async requestAccess(row) {
      try {
        const access = { id: row.ID, org: this.$org.current };
        const response = await axios.post('http://localhost:3000/access', access);
        console.log(response.data);
        this.$message.success(`${row.ID} 请求已申请`);
      } catch (error) {
        this.$message.error(`请求失败: ${error}`);
      }
    },
    async downloadRequests(row) {
      this.selectedAsset = row;
      console.log(this.selectedAsset);
      this.downloadDialogVisible = true;
    },
    async handleDownload() {
      console.log('文件CID:', this.selectedAsset.IPFScid);
      try {
        const download = { id: this.selectedAsset.ID, org: this.$org.current };
        const response = await axios.post('http://localhost:3000/download', download);
        console.log(response.data.result.replace(/"/g, ''));
        const cid = response.data.result.replace(/"/g, '');
        // 从 IPFS 获取文件内容
        const ipfsResponse = await ipfs.get(cid);
        const chunks = [];
        for await (const chunk of ipfsResponse) {
          chunks.push(chunk);
        }
        // 合并数据并创建 Blob
        const fileData = new Blob(chunks);
        // 创建下载链接并触发下载
        const downloadUrl = window.URL.createObjectURL(fileData);
        const link = document.createElement('a');
        link.href = downloadUrl;
        // 设置文件名（示例使用 CID，建议根据实际需求调整）
        link.download = this.selectedAsset.Filename;
        document.body.appendChild(link);
        link.click();
        // 清理资源
        window.URL.revokeObjectURL(downloadUrl);
        document.body.removeChild(link);

        this.$message.success(`${this.selectedAsset.ID} 已下载`);
      } catch (error) {
        this.$message.error(`请求失败: ${error}`);
      }
      this.downloadDialogVisible = false;
    }
  },
  mounted() {
    this.load();
  },
};
</script>

<style scoped>
.data-container {
  padding: 20px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.section {
  margin-bottom: 30px;
  background: #fff;
  border: 1px solid #EBEEF5;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
}

.section-title {
  color: #409EFF;
  font-size: 16px;
  font-weight: 500;
  margin: 0 0 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid #EBEEF5;
}

.button-group {
  margin-bottom: 20px;
}

.el-table {
  border: 1px solid #EBEEF5;
  border-radius: 8px;
}

.el-table>>>th {
  background-color: #FAFAFA !important;
  color: #303133;
  font-weight: 600;
  height: 48px;
}

.el-table>>>td {
  height: 48px;
  color: #606266;
  border-bottom: 1px solid #EBEEF5 !important;
}

.el-table>>>.el-table__row:hover td {
  background-color: #F5F7FA !important;
}

.el-button {
  margin-right: 8px;
}

.el-button--small {
  padding: 7px 12px;
  font-size: 12px;
}

.el-dialog {
  border-radius: 8px;
}

.el-form-item {
  margin-bottom: 18px;
}

.el-input__inner {
  height: 32px;
  line-height: 32px;
}
</style>
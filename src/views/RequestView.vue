<template>
  <div class="request-container">
    <!-- 表格1：我的数据请求（作为上传者的请求） -->
    <div class="section">
      <h3 class="section-title">我上传数据的访问请求</h3>
      <el-table :data="myDataRequests" style="width: 100%">
        <el-table-column prop="RequestID" label="请求ID"></el-table-column>
        <el-table-column prop="AssetID" label="数据ID"></el-table-column>
        <el-table-column prop="RequesterMSP" label="申请组织"></el-table-column>
        <el-table-column prop="RequestTime" label="请求时间">
          <template slot-scope="{ row }">
            {{ formatTimestamp(row.RequestTime) }}
          </template>
        </el-table-column>
        <el-table-column prop="Status" label="状态">
          <template slot-scope="{ row }">
            <el-tag :type="statusTagType(row.Status)" effect="plain">
              {{ row.Status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作">
          <template slot-scope="{ row }">
            <el-button type="success" size="small" @click="approveRequest(row.RequestID)"
              v-if="row.Status === 'pending'">批准</el-button>
            <el-button type="danger" size="small" @click="rejectRequest(row.RequestID)"
              v-if="row.Status === 'pending'">拒绝</el-button>
            <span v-if="row.Status !== 'pending'">-</span>
          </template>
        </el-table-column>
      </el-table>
    </div>
    <!-- 表格2：我的访问请求（我发起的访问请求） -->
    <div class="section">
      <h3 class="section-title">我发起的访问请求</h3>
      <el-table :data="myAccessRequests" style="width: 100%">
        <el-table-column prop="RequestID" label="请求ID"></el-table-column>
        <el-table-column prop="AssetID" label="数据ID"></el-table-column>
        <el-table-column prop="UploaderMSP" label="数据所属组织"></el-table-column>
        <el-table-column prop="RequestTime" label="请求时间">
          <template slot-scope="{ row }">
            {{ formatTimestamp(row.RequestTime) }}
          </template>
        </el-table-column>
        <el-table-column prop="Status" label="状态">
          <template slot-scope="{ row }">
            <el-tag :type="statusTagType(row.Status)" effect="plain">
              {{ row.Status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="ResponseTime" label="响应时间">
          <template slot-scope="{ row }">
            {{ row.ResponseTime ? formatTimestamp(row.ResponseTime) : '-' }}
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script>
import axios from "axios";
export default {
  data() {
    return {
      userRole: `Org${this.$org.current.slice(3)}MSP`,
      allRequests: []
    };
  },
  computed: {
    myDataRequests() {
      return this.allRequests.filter(req => req.UploaderMSP === this.userRole);
    },
    myAccessRequests() {
      return this.allRequests.filter(req => req.RequesterMSP === this.userRole);
    }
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
    // 状态标签样式
    statusTagType(Status) {
      return {
        pending: 'warning',
        approved: 'success',
        rejected: 'danger'
      }[Status] || 'info';
    },
    async loadRequests() {
      try {
        const pending = { org: this.$org.current };
        const response = await axios.post('http://localhost:3000/pending', pending);
        this.allRequests = JSON.parse(response.data.result).map(
          (item) => item
        );
      } catch (error) {
        console.error(`加载请求失败: ${error}`);
      }
    },
    // 审批请求
    async approveRequest(RequestID) {
      try {
        // await contract.submitTransaction('ApproveRequest', requestId);
        const approve = { id: RequestID, org: this.$org.current };
        const response = await axios.post('http://localhost:3000/approve', approve);
        this.updateRequestStatus(RequestID, 'approved');
        this.$message.success(`请求 ${RequestID} 已批准`);
      } catch (error) {
        this.$message.error(`审批失败: ${error}`);
      }
    },
    // 拒绝请求
    async rejectRequest(RequestID) {
      try {
        // await contract.submitTransaction('RejectRequest', requestId);
        const reject = { id: RequestID, org: this.$org.current };
        const response = await axios.post('http://localhost:3000/reject', reject);
        this.updateRequestStatus(RequestID, 'rejected');
        this.$message.warning(`请求 ${RequestID} 已拒绝`);
      } catch (error) {
        this.$message.error(`拒绝失败: ${error}`);
      }
    },
    // 更新本地数据状态（实际应从链码重新拉取）
    updateRequestStatus(RequestID, Status) {
      const index = this.allRequests.findIndex(req => req.RequestID === RequestID);
      if (index > -1) {
        this.allRequests[index].Status = Status;
        this.allRequests[index].ResponseTime = Date.now() / 1000 | 0;
      }
    }
  },
  mounted() {
    this.loadRequests();
  },
};
</script>

<style scoped>
.request-container {
  padding: 20px;
}

.section {
  margin-bottom: 40px;
  background: #f5f7fa;
  border-radius: 8px;
  padding: 20px;
}

.section-title {
  color: #409eff;
  margin-bottom: 15px;
}

/* 表格行悬停效果 */
.el-table>>>.el-table__row:hover {
  background-color: #ebf5ff !important;
}

/* 操作按钮间距 */
.el-button+.el-button {
  margin-left: 8px;
}

.el-table>>>th {
  background-color: #FAFAFA !important;
  color: #303133;
  font-weight: 600;
  height: 48px;
}
</style>
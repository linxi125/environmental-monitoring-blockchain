<template>
  <div id="app">
    <Header />
    <router-view></router-view>
  </div>
</template>

<script>
import Header from './components/Header.vue';
import Vue from 'vue';
const org = new Vue({
  data() {
    return {
      current: localStorage.getItem('globalOrg') || 'org1'
    }
  },
  methods: {
    setCurrent(newOrg) {
      this.current = newOrg
      localStorage.setItem('globalOrg', newOrg)
    }
  }
})
Vue.prototype.$org = org

export default {
  components: {
    Header,
  },
};
</script>

<style>
* {
  margin: 0;
  padding: 0;
}

#app {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}
</style>
import Vue from 'vue'
import VueRouter from 'vue-router'
import DataView from '../views/DataView.vue'
import RequestView from '../views/RequestView.vue'
import MapView from '../views/MapView.vue'
import TraceView from '../views/TraceView.vue'
Vue.use(VueRouter)

const router = new VueRouter({
  mode: 'history',
  base: import.meta.env.BASE_URL,
  routes: [
    {
      path: '/',
      name: 'map',
      component: MapView
    },
    {
      path: '/data',
      name: 'data',
      component: DataView
    },
    {
      path: '/request',
      name: 'request',
      component: RequestView
    },
    {
      path: '/trace',
      name: 'trace',
      component: TraceView
    },
  ]
})

export default router

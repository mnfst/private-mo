import { createRouter, createWebHistory } from 'vue-router';

// As in Open WebUI, the chat view lives in the app layout and the URL only drives it.
const empty = { render: () => null };

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: empty },
    { path: '/c/:id', component: empty },
  ],
});

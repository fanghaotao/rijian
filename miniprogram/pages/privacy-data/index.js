const { guardPrivateSpace } = require('../../utils/guards');

Page({
  data: {
    rules: [
      {
        title: '谁能看见',
        desc: '这个小空间里的内容默认只对你们两个人可见。',
      },
      {
        title: '谁能修改',
        desc: '你可以修改自己留下的文字和照片，不会替对方改内容。',
      },
      {
        title: '谁能删除',
        desc: '已有对方内容的共同记录，不允许一方单独删除整条记录。',
      },
      {
        title: '关闭后怎样',
        desc: '关闭后停止互动，记录进入只读或后续处理状态。',
      },
    ],
  },

  onShow() {
    guardPrivateSpace();
  },

  handleClose() {
    wx.navigateTo({
      url: '/pages/close-space/index',
    });
  },
});

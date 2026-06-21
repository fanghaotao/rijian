Component({
  properties: {
    fallback: {
      type: String,
      value: 'today',
    },
    title: {
      type: String,
      value: '',
    },
  },

  methods: {
    handleBack() {
      const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];

      if (pages.length > 1) {
        wx.navigateBack({ delta: 1 });
        return;
      }

      if (this.properties.fallback === 'welcome') {
        wx.reLaunch({
          url: '/pages/welcome/index',
        });
        return;
      }

      wx.switchTab({
        url: '/pages/today/index',
      });
    },
  },
});

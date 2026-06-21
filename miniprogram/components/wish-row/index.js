Component({
  properties: {
    wish: {
      type: Object,
      value: {},
    },
  },
  methods: {
    handleTap() {
      this.triggerEvent('select', { wish: this.properties.wish });
    },
  },
});

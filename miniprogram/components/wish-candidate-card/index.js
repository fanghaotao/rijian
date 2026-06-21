Component({
  properties: {
    wish: {
      type: Object,
      value: {},
    },
  },
  methods: {
    handleDoToday() {
      this.triggerEvent('dotoday', { wish: this.properties.wish });
    },
    handleChange() {
      this.triggerEvent('change');
    },
  },
});

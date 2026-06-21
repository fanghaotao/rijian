Component({
  properties: {
    record: {
      type: Object,
      value: {},
    },
  },
  methods: {
    handleTap() {
      this.triggerEvent('open', { record: this.properties.record });
    },
  },
});

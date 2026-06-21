Component({
  properties: {
    day: {
      type: Object,
      value: {},
    },
  },
  methods: {
    handleOpen() {
      this.triggerEvent('open', { day: this.properties.day });
    },
  },
});

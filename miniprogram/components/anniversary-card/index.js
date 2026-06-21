Component({
  properties: {
    anniversary: {
      type: Object,
      value: {},
    },
    home: {
      type: Boolean,
      value: false,
    },
  },

  methods: {
    handleOpen() {
      this.triggerEvent('open', { anniversary: this.properties.anniversary });
    },

    handleStart() {
      this.triggerEvent('start', { anniversary: this.properties.anniversary });
    },
  },
});

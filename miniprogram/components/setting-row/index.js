Component({
  properties: {
    danger: {
      type: Boolean,
      value: false,
    },
    desc: {
      type: String,
      value: '',
    },
    title: {
      type: String,
      value: '',
    },
  },
  methods: {
    handleTap() {
      this.triggerEvent('select', {
        title: this.properties.title,
      });
    },
  },
});

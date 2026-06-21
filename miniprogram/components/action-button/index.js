Component({
  properties: {
    block: {
      type: Boolean,
      value: true,
    },
    disabled: {
      type: Boolean,
      value: false,
    },
    loading: {
      type: Boolean,
      value: false,
    },
    text: {
      type: String,
      value: '',
    },
    variant: {
      type: String,
      value: 'primary',
    },
  },
  methods: {
    handleTap() {
      if (this.properties.disabled || this.properties.loading) {
        return;
      }
      this.triggerEvent('actiontap');
    },
  },
});

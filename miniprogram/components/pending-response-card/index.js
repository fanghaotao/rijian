Component({
  properties: {
    record: {
      type: Object,
      value: {},
    },
  },
  methods: {
    handleSeen() {
      this.triggerEvent('seen');
    },
    handleReplenish() {
      this.triggerEvent('replenish');
    },
    handleCompleted() {
      this.triggerEvent('completed');
    },
    handleLater() {
      this.triggerEvent('later');
    },
  },
});

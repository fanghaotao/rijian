Component({
  properties: {
    view: {
      type: Object,
      value: {},
    },
  },
  methods: {
    handlePrimary() {
      const actionByKind = {
        accepted: 'complete',
        pending_me: 'seen',
        recommendation: 'accept',
        saved: 'openrecord',
        waiting_partner: 'replenish',
      };
      this.triggerEvent(actionByKind[this.properties.view.kind] || 'primary');
    },
    handleSecondary() {
      const actionByKind = {
        accepted: 'pause',
        pending_me: 'replenish',
        recommendation: 'change',
        saved: 'addwish',
        waiting_partner: 'openrecord',
      };
      this.triggerEvent(actionByKind[this.properties.view.kind] || 'secondary');
    },
    handleExtra() {
      this.triggerEvent('pickwish');
    },
    handleCustom() {
      this.triggerEvent('custom');
    },
  },
});

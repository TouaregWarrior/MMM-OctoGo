/* MagicMirror
 * Module: MMM-OctoGo
 *
 * Modified for Octopus Go Tariff by TouaregWarrior
 * Based on MMM-OctoMon by Chris Thomas
 * MIT Licensed.
 */

Module.register("MMM-OctoGo", {
	defaults: {
		elecApiUrl: "",
		elecExpApiUrl: "",
		gasApiUrl: "",
		api_key: "",
		updateInterval: 60000 * 60,
		displayDays: 7,
		showDate: false,
		width: "450px",
		elecMedium: 1.50,
		elecHigh: 3.00,
		elecCostKWH: 0.2698,
		elecCostSC: 0.5492,
		elecExpMedium: 0.50,
		elecExpHigh: 1.00,
		elecExpCostKWH: 0.15,
		elecExpCostSC: 0,
		gasMedium: 1.50,
		gasHigh: 3.00,
		gasCostKWH: 0.0608,
		gasCostSC: 0.2949,
		cheapStartTime: "00:30",
		cheapEndTime: "05:30",
		cheapElecRate: 0.08,
		decimalPlaces: 2,
		showUpdateTime: true,
		retryDelay: 5000,
		animationSpeed: 2000,
		vatRate: 0.05,
		gasConsumptionUnit: "m3",
		gasCalorificValue: 39.2
	},

 getStyles() {
   return ["MMM-OctoGo.css"];
 },
 start() {
   this.snapshot = null;
   this.sendSocketNotification("OCTOGO_SUBSCRIBE", {identifier: this.identifier});
 },
 notificationReceived(notification) {
   if (notification === "DOM_OBJECTS_CREATED") this.sendSocketNotification("OCTOGO_SUBSCRIBE", {identifier: this.identifier});
 },
 socketNotificationReceived(notification, payload) {
   if (notification !== "OCTOGO_DATA" || payload.identifier !== this.identifier) return;
   this.snapshot = payload;
   this.updateDom(this.config.animationSpeed);
 },
 getHeader() {
   const stamp = this.snapshot?.lastSuccess;
   return this.data.header + (this.config.showUpdateTime ? ` (${stamp ? new Date(stamp).toLocaleTimeString("en-GB", {timeZone:"Europe/London"}) : "waiting"})` : "");
 },
 getDom() {
   const wrapper = document.createElement("div");
   const table = document.createElement("table");
   table.className = "octogo-table";
   const header = table.insertRow();
   header.insertCell();
   for (const label of ["Electricity", "Export", "Gas"]) {
     const heading = header.insertCell();
     heading.colSpan = 2;
     heading.className = "octogo-group";
     heading.textContent = label;
   }
   const c = this.config;
   const dateKey = date => new Intl.DateTimeFormat("en-CA", {timeZone:"Europe/London", year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
   const today = dateKey(new Date());
   const cursor = new Date(today + "T12:00:00Z");
   const channels = ["electricity", "export", "gas"];
   for (let i=0; i<c.displayDays; i++) {
     const row = table.insertRow();
     const key = dateKey(cursor);
     row.insertCell().textContent = cursor.toLocaleDateString("en-GB", {timeZone:"Europe/London",weekday:"short"}) +
       (c.showDate ? " " + cursor.toLocaleDateString("en-GB", {timeZone:"Europe/London"}) : "");
     for (const channel of channels) {
       const cell = row.insertCell(); cell.className = "octogo-group";
       const state = this.snapshot?.channels?.[channel];
       const entries = state?.results?.filter(e => dateKey(new Date(e.interval_start)) === key) || [];
       if (!entries.length && (!state || state.disabled || state.error)) { cell.colSpan = 2; cell.textContent = "—"; cell.style.color = "#888"; continue; }
       let total = 0, cost = 0, medium, high, highColor = "red";
       if (channel === "electricity") {
         medium=c.elecMedium; high=c.elecHigh; cost=Number(c.elecCostSC);
         for (const e of entries) { const k=Number(e.consumption); total+=k; cost+=k*(this._isInCheapPeriod(new Date(e.interval_start)) ? c.cheapElecRate : c.elecCostKWH); }
       } else if (channel === "export") {
         medium=c.elecExpMedium; high=c.elecExpHigh; highColor="green";
         total=entries.reduce((a,e)=>a+Number(e.consumption),0); cost=total*c.elecExpCostKWH+Number(c.elecExpCostSC);
       } else {
         medium=c.gasMedium; high=c.gasHigh;
         total=entries.reduce((a,e)=>a+Number(e.consumption),0)*(c.gasConsumptionUnit === "kWh" ? 1 : 1.02264*c.gasCalorificValue/3.6);
         cost=(total*c.gasCostKWH+Number(c.gasCostSC))*(1+Number(c.vatRate));
       }
       const displayedCost = Number(cost.toFixed(2));
       cell.style.color=!entries.length?"#aaa":displayedCost>=high?highColor:displayedCost>=medium?"orange":"white";
       cell.textContent = total.toFixed(c.decimalPlaces);
       const unit = document.createElement("span");
       unit.className = "octogo-unit";
       unit.textContent = "kWh";
       cell.appendChild(unit);
       const price = row.insertCell();
       price.style.color = cell.style.color;
       price.textContent = `£${cost.toFixed(2)}`;
       if (state.error) cell.prepend("* ");

     }
     cursor.setUTCDate(cursor.getUTCDate()-1);
   }
   // The MagicMirror header sits outside the content wrapper.
   const rawWidth = String(c.width ?? "").trim();
   const width = /^\d+(?:\.\d+)?(?:px)?$/i.test(rawWidth) && parseFloat(rawWidth) > 0
     ? parseFloat(rawWidth) + "px" : "450px";
   const root = document.getElementById(this.identifier);
   if (root) {
     root.style.width = width;
     root.style.maxWidth = "100%";
   }
   wrapper.className = "octogo-content";
   wrapper.style.width = width;
   wrapper.appendChild(table);

   // Fit unusually wide readings or small columns without changing other modules.
   this.fitObserver?.disconnect();
   if (typeof ResizeObserver !== "undefined") {
     const fit = () => {
       if (!root) {
         const host = wrapper.closest(".MMM-OctoGo");
         if (host) Object.assign(host.style, {width, maxWidth: "100%"});
       }
       if (!wrapper.clientWidth) return;
       table.style.zoom = "1";
       const ratio = wrapper.clientWidth / table.getBoundingClientRect().width;
       if (ratio < 1) {
         table.style.zoom = String(ratio);
         for (let i = 0; i < 3; i++) {
           const actual = table.getBoundingClientRect().width;
           if (actual <= wrapper.clientWidth + 0.5) break;
           table.style.zoom = String(Number(table.style.zoom) * wrapper.clientWidth / actual * 0.99);
         }
       }
     };
     this.fitObserver = new ResizeObserver(fit);
     this.fitObserver.observe(wrapper);
     document.fonts?.ready.then(fit);
   }
   if (!this.snapshot || Object.values(this.snapshot.channels).some(s=>s.error)) {
     const note=document.createElement("div"); note.className="xsmall dimmed";
     note.textContent=!this.snapshot?"Loading energy data…":"* Last available readings; update failed (see PM2 logs).";
     wrapper.appendChild(note);
   }
   return wrapper;
 },
 _isInCheapPeriod(date) {
   const parts = new Intl.DateTimeFormat("en-GB", {timeZone:"Europe/London",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(date).split(":").map(Number);
   const mins=parts[0]*60+parts[1];
   const parse=s=>{const [h,m]=s.split(":").map(Number);return h*60+m;};
   const start=parse(this.config.cheapStartTime), end=parse(this.config.cheapEndTime);
   return start<end?mins>=start&&mins<end:start>end&&(mins>=start||mins<end);
 }
});

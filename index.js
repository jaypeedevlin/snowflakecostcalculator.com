const GEN2_MULTIPLIERS = { aws: 1.35, gcp: 1.35, azure: 1.25 };
// Gen 2 is only offered up to 4XL (128 credits/hr)
const GEN2_MAX_CREDITS = 128;
const GEN2_HINT = 'New warehouses have defaulted to Gen 2 since June 2026.';
const GEN2_UNAVAILABLE_HINT = 'Gen 2 is available up to 4XL.';
const FIELDS = ['warehouseMultiplier', 'runtimeMinutes', 'costPerCredit', 'isGen2', 'cloudProvider', 'multiplier'];

class SnowflakeCalculator {
	constructor() {
		this.form = document.getElementById('calculatorForm');
		this.isGen2 = document.getElementById('isGen2');
		this.cloudProviderContainer = document.getElementById('cloudProviderContainer');
		this.gen2Hint = document.getElementById('gen2Hint');
		this.minutes = document.getElementById('minutes');
		this.cost = document.getElementById('cost');
		this.out = Object.fromEntries(
			['result', 'resultLabel', 'dockLabel', 'dockValue', 'credits', 'rate', 'perRun', 'perRunRow', 'monthly', 'monthlyRow', 'formula']
				.map(id => [id, document.getElementById(id)])
		);

		this.form.addEventListener('input', () => this.calculate());
		this.form.addEventListener('change', () => this.calculate());
		this.form.addEventListener('submit', e => e.preventDefault());

		this.restore();
		this.calculate();
		this.watchResult();
	}

	watchResult() {
		const dock = document.getElementById('dock');
		if (!('IntersectionObserver' in window)) return;
		new IntersectionObserver(([entry]) => {
			dock.classList.toggle('show', !entry.isIntersecting && entry.boundingClientRect.top > 0);
		}).observe(this.out.result);
	}

	radio(name) {
		return this.form.elements[name].value;
	}

	setRadio(name, value) {
		const input = this.form.querySelector(`input[name="${name}"][value="${value}"]`);
		if (input) input.checked = true;
	}

	calculate() {
		const creditsPerHour = parseInt(this.radio('warehouse')) || 0;
		const runtimeMinutes = parseFloat(this.minutes.value) || 0;
		const baseCost = parseFloat(this.cost.value) || 0;
		const frequency = parseInt(this.radio('multiplier'));
		const cloudProvider = this.radio('cloudProvider');
		const gen2Available = creditsPerHour <= GEN2_MAX_CREDITS;
		const isGen2 = this.isGen2.checked && gen2Available;

		this.isGen2.disabled = !gen2Available;
		this.form.querySelectorAll('input[name="cloudProvider"]').forEach(input => { input.disabled = !gen2Available; });
		this.cloudProviderContainer.hidden = !this.isGen2.checked;
		this.gen2Hint.textContent = gen2Available ? GEN2_HINT : GEN2_UNAVAILABLE_HINT;

		const rate = isGen2 ? baseCost * (GEN2_MULTIPLIERS[cloudProvider] || 1) : baseCost;
		const credits = creditsPerHour * runtimeMinutes / 60;
		const perRun = credits * rate;
		const recurring = !isNaN(frequency);

		const label = recurring ? 'Cost per year' : 'Cost per run';
		const headline = this.currency(recurring ? perRun * frequency : perRun);
		this.out.resultLabel.textContent = label;
		this.out.result.textContent = headline;
		this.out.dockLabel.textContent = label;
		this.out.dockValue.textContent = headline;
		this.out.credits.textContent = credits.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
		this.out.rate.textContent = this.currency(rate);
		this.out.perRunRow.hidden = !recurring;
		this.out.monthlyRow.hidden = !recurring;
		if (recurring) {
			this.out.perRun.textContent = this.currency(perRun);
			this.out.monthly.textContent = this.currency(perRun * frequency / 12);
		}

		const gen2Note = isGen2 ? ` × ${GEN2_MULTIPLIERS[cloudProvider]} Gen 2` : '';
		this.out.formula.textContent =
			`${creditsPerHour} credit${creditsPerHour === 1 ? '' : 's'}/hr × ${runtimeMinutes} min × ${this.currency(baseCost)}${gen2Note}`;

		this.save({
			warehouseMultiplier: creditsPerHour,
			runtimeMinutes,
			costPerCredit: baseCost,
			isGen2: this.isGen2.checked,
			cloudProvider,
			multiplier: this.radio('multiplier'),
		});
	}

	currency(amount) {
		return amount.toLocaleString('en-US', {
			style: 'currency',
			currency: 'USD',
			minimumFractionDigits: 2,
			maximumFractionDigits: 2,
		});
	}

	save(values) {
		const expires = new Date(Date.now() + 31536000000).toUTCString();
		FIELDS.forEach(key => {
			document.cookie = `${key}=${encodeURIComponent(values[key])};expires=${expires};path=/;SameSite=Strict`;
		});
	}

	restore() {
		const cookies = Object.fromEntries(
			document.cookie.split(';').map(c => c.trim().split('=').map(decodeURIComponent))
		);

		this.setRadio('warehouse', parseInt(cookies.warehouseMultiplier) || 1);
		this.minutes.value = parseFloat(cookies.runtimeMinutes) || 60;
		this.cost.value = parseFloat(cookies.costPerCredit) || 2;
		this.isGen2.checked = cookies.isGen2 !== 'false';
		if (cookies.cloudProvider) this.setRadio('cloudProvider', cookies.cloudProvider);
		if (cookies.multiplier !== undefined) this.setRadio('multiplier', cookies.multiplier);
	}
}

new SnowflakeCalculator();

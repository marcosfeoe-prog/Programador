import { el } from './dom.js';
export class CareerUI { constructor(app, menu) { this.app = app; this.menu = menu; this.root = el('<div class="career" hidden></div>'); app.ui.append(this.root); } summary() { return ''; } open() {} }

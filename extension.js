// Copyright (c) 2025 Gabriell Araujo
// SPDX-License-Identifier: GPL-2.0-or-later
//
// This program is free software; you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation; either version 2 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program; if not, see <https://www.gnu.org/licenses/>.
//
// This file is part of the Window-Aware Wallpaper extension for Cinnamon.

var Gio = imports.gi.Gio;
var Meta = imports.gi.Meta;
var GLib = imports.gi.GLib;
var Mainloop = imports.mainloop;
var Settings = imports.ui.settings;

var prefs = {};
var settings = null;

var timerId = 0;
var currentState = null; // "empty" | "busy"
var pendingState = null; // desired state waiting stability
var pendingSinceUs = 0;

var displaySignals = [];
var settingsSignals = [];

function init(metadata) {
	settings = new Settings.ExtensionSettings(prefs, metadata.uuid);
}

function enable() {
	currentState = null;
	pendingState = null;
	pendingSinceUs = 0;

	_disconnectSignals();

	// settings changes
	settingsSignals.push(settings.connect("changed::poll-interval-ms", _restartTimer));
	settingsSignals.push(settings.connect("changed::switch-delay-ms", _forceUpdate));
	settingsSignals.push(settings.connect("changed::wallpaper-empty", _forceUpdate));
	settingsSignals.push(settings.connect("changed::wallpaper-busy", _forceUpdate));
	settingsSignals.push(settings.connect("changed::only-current-workspace", _forceUpdate));
	settingsSignals.push(settings.connect("changed::count-only-normal", _forceUpdate));
	settingsSignals.push(settings.connect("changed::picture-aspect-empty", _forceUpdate));
	settingsSignals.push(settings.connect("changed::picture-aspect-busy", _forceUpdate));

	// display/window changes (faster response than polling alone)
	try { displaySignals.push(global.display.connect("showing-desktop-changed", _forceUpdate)); } catch (e) {}
	try { displaySignals.push(global.display.connect("window-created", _forceUpdate)); } catch (e) {}
	try { displaySignals.push(global.display.connect("notify::focus-window", _forceUpdate)); } catch (e) {}

	_restartTimer();
	_updateWallpaper();
}

function disable() {
	if (timerId) {
		Mainloop.source_remove(timerId);
		timerId = 0;
	}
	_disconnectSignals();

	currentState = null;
	pendingState = null;
	pendingSinceUs = 0;
}

function _disconnectSignals() {
	var i;
	for (i = 0; i < settingsSignals.length; i++) {
		try { settings.disconnect(settingsSignals[i]); } catch (e) {}
	}
	settingsSignals = [];

	for (i = 0; i < displaySignals.length; i++) {
		try { global.display.disconnect(displaySignals[i]); } catch (e) {}
	}
	displaySignals = [];
}

function _restartTimer() {
	if (timerId) {
		Mainloop.source_remove(timerId);
		timerId = 0;
	}

	var interval = Number(settings.getValue("poll-interval-ms"));
	if (!interval || interval < 50) interval = 200;

	timerId = Mainloop.timeout_add(interval, function () {
			_updateWallpaper();
			return true;
			});
}

function _forceUpdate() {
	// Re-evaluate immediately
	pendingState = null;
	pendingSinceUs = 0;
	_updateWallpaper();
}

function _isShowingDesktop() {
	try {
		if (global.display.get_showing_desktop) return !!global.display.get_showing_desktop();
		if (typeof global.display.showing_desktop !== "undefined") return !!global.display.showing_desktop;
	} catch (e) {}
	return false;
}

function _setWallpaper(pathOrUri, aspect) {
	if (!pathOrUri) return;

	var s = String(pathOrUri).trim();
	if (s === "") return;

	var uri = s;
	if (uri.indexOf("://") === -1) {
		uri = Gio.File.new_for_path(uri).get_uri();
	}

	try {
		var bg = new Gio.Settings({ schema: "org.cinnamon.desktop.background" });
		bg.set_string("picture-uri", uri);

		if (aspect && String(aspect).trim() !== "") {
			bg.set_string("picture-options", String(aspect));
		}

		// Optional key on some setups
		try {
			if (bg.settings_schema.list_keys().indexOf("picture-uri-dark") >= 0) {
				bg.set_string("picture-uri-dark", uri);
			}
		} catch (e2) {}
	} catch (e) {
		global.logError(e);
	}
}


function _isActorActuallyVisible(actor) {
	// Show Desktop often hides actors without setting minimized=true
	try {
		if (actor.get_visible && !actor.get_visible()) return false;
		if (typeof actor.visible !== "undefined" && !actor.visible) return false;
		if (typeof actor.opacity !== "undefined" && actor.opacity === 0) return false;
	} catch (e) {}
	return true;
}

function _countVisibleWindows() {
	var onlyCurrent = !!settings.getValue("only-current-workspace");
	var onlyNormal = !!settings.getValue("count-only-normal");
	var actors = global.get_window_actors();

	var count = 0;
	var i;

	for (i = 0; i < actors.length; i++) {
		var actor = actors[i];
		var w = actor.meta_window;
		if (!w) continue;

		// If actor is hidden (Show Desktop), treat as not visible
		if (!_isActorActuallyVisible(actor)) continue;

		// minimized is still relevant for normal minimize
		if (w.minimized) continue;

		if (onlyCurrent && !w.showing_on_its_workspace()) continue;

		if (onlyNormal) {
			var t = w.get_window_type();
			var ok = (t === Meta.WindowType.NORMAL ||
					t === Meta.WindowType.DIALOG ||
					t === Meta.WindowType.MODAL_DIALOG);
			if (!ok) continue;
		}

		count++;
	}

	return count;
}

function _desiredState() {
	if (_isShowingDesktop()) return "empty"; // explicit, deterministic
	return (_countVisibleWindows() === 0) ? "empty" : "busy";
}

function _updateWallpaper() {
	var desired = _desiredState();
	if (desired === currentState) {
		pendingState = null;
		pendingSinceUs = 0;
		return;
	}

	var delayMs = Number(settings.getValue("switch-delay-ms"));
	if (!delayMs || delayMs < 0) delayMs = 0;

	if (delayMs === 0) {
		_applyState(desired);
		return;
	}

	var nowUs = GLib.get_monotonic_time();

	if (pendingState !== desired) {
		pendingState = desired;
		pendingSinceUs = nowUs;
		return;
	}

	var elapsedMs = (nowUs - pendingSinceUs) / 1000.0;
	if (elapsedMs >= delayMs) {
		_applyState(desired);
		pendingState = null;
		pendingSinceUs = 0;
	}
}

function _applyState(st) {
	var emptyWp = settings.getValue("wallpaper-empty");
	var busyWp  = settings.getValue("wallpaper-busy");

	var aspectEmpty = settings.getValue("picture-aspect-empty");
	var aspectBusy  = settings.getValue("picture-aspect-busy");

	if (st === "empty") _setWallpaper(emptyWp, aspectEmpty);
	else _setWallpaper(busyWp, aspectBusy);

	currentState = st;
}


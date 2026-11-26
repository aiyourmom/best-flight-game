// Kestrel Ridge — the HUD. A 2D canvas laid over the 3D view: an attitude
// indicator, airspeed and altitude tapes, a heading compass, throttle, fuel
// and hull gauges, the mission panel and warnings. Lit instruments on a dark
// glass, so they read at a glance even when the screenshot is shrunk.
export function createHud(canvas) {
  const ctx = canvas.getContext('2d');
  let w = 1280;
  let h = 720;

  function resize(width, height) {
    w = width;
    h = height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const FONT = '600 13px system-ui, sans-serif';
  const FONT_BIG = '700 26px system-ui, sans-serif';
  const FONT_MED = '700 17px system-ui, sans-serif';

  function panel(x, y, pw, ph, alpha) {
    ctx.fillStyle = `rgba(10, 16, 24, ${alpha ?? 0.55})`;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, pw, ph, 8);
    ctx.fill();
    ctx.stroke();
  }

  function text(str, x, y, font, color, align) {
    ctx.font = font || FONT;
    ctx.fillStyle = color || '#eef4f8';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  // The attitude indicator: a rolling ball of sky over ground, with the
  // horizon line, pitch ladder and a fixed aircraft symbol.
  function attitude(cx, cy, r, pitch, roll) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(-roll);
    const pitchPx = pitch * r * 1.6;
    ctx.translate(0, pitchPx);
    ctx.fillStyle = '#2f6fb2';
    ctx.fillRect(-r * 2, -r * 2, r * 4, r * 2);
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(-r * 2, 0, r * 4, r * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 2, 0);
    ctx.lineTo(r * 2, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (const p of [-0.3, -0.15, 0.15, 0.3]) {
      const y = p * r * 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, y);
      ctx.lineTo(r * 0.45, y);
      ctx.stroke();
    }
    ctx.restore();
    // Fixed aircraft symbol: a bright chevron that never moves.
    ctx.strokeStyle = '#ffc21c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy + 6);
    ctx.lineTo(cx - 6, cy);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx + 26, cy + 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function gauge(x, y, gw, label, frac, color, warn) {
    panel(x, y, gw, 46, 0.5);
    text(label, x + 10, y + 12, FONT, '#9fb4c4');
    const barX = x + 10;
    const barW = gw - 20;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(barX, y + 26, barW, 9);
    ctx.fillStyle = warn ? '#ff5a4e' : color;
    ctx.fillRect(barX, y + 26, Math.max(0, Math.min(1, frac)) * barW, 9);
  }

  function compass(cx, cy, headingDeg) {
    const labels = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    panel(cx - 150, cy - 24, 300, 48, 0.5);
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - 150, cy - 24, 300, 48);
    ctx.clip();
    for (let d = -180; d <= 180; d += 15) {
      let deg = (headingDeg + d + 360) % 360;
      const x = cx + d * 1.4;
      if (x < cx - 150 || x > cx + 150) continue;
      const major = deg % 45 === 0;
      ctx.strokeStyle = major ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, cy + 16);
      ctx.lineTo(x, cy + (major ? 2 : 8));
      ctx.stroke();
      if (major) text(labels[Math.round(deg / 45) % 8], x, cy - 6, FONT, '#eef4f8', 'center');
      else if (deg % 90 === 0) text(String(deg).padStart(3, '0'), x, cy - 6, FONT, '#eef4f8', 'center');
    }
    ctx.restore();
    ctx.fillStyle = '#ffc21c';
    ctx.beginPath();
    ctx.moveTo(cx, cy + 20);
    ctx.lineTo(cx - 6, cy + 12);
    ctx.lineTo(cx + 6, cy + 12);
    ctx.closePath();
    ctx.fill();
    text(`${String(Math.round(headingDeg)).padStart(3, '0')}°`, cx, cy - 34, FONT_MED, '#ffc21c', 'center');
  }

  function draw(state) {
    const { flight, mission, wind, time, mode, fps } = state;
    ctx.clearRect(0, 0, w, h);
    const headingDeg = ((flight.heading * 180) / Math.PI + 360) % 360;
    const altFt = Math.max(0, Math.round((flight.y - 9) * 3.28084));
    const speedKt = Math.round(flight.speed * 1.94384);
    const vsFpm = Math.round(flight.vspeed * 196.85);

    // Top-left: speed, altitude, vertical speed.
    panel(14, 14, 132, 108, 0.55);
    text('AIRSPEED', 26, 30, FONT, '#9fb4c4');
    text(`${speedKt}`, 26, 56, FONT_BIG, '#ffffff');
    text('KT', 96, 60, FONT, '#9fb4c4');
    text(`VS ${vsFpm >= 0 ? '+' : ''}${vsFpm} FPM`, 26, 84, FONT, vsFpm < -900 ? '#ff5a4e' : '#cfe0ea');
    text(`ALT ${altFt.toLocaleString()} FT`, 26, 104, FONT, '#cfe0ea');

    // Top-centre: compass tape.
    compass(w / 2, 44, headingDeg);

    // Top-right: score, mission, timer.
    panel(w - 246, 14, 232, 108, 0.55);
    text('SCORE', w - 234, 30, FONT, '#9fb4c4');
    text(String(mission.score), w - 234, 56, FONT_BIG, '#ffffff');
    const missionName = mission.mode === 'rings' ? 'RING RUN' : mission.mode === 'landing' ? 'LANDING' : 'FREE FLIGHT';
    text(missionName, w - 234, 84, FONT, '#ffc21c');
    const mm = Math.floor(mission.elapsed / 60);
    const ss = String(Math.floor(mission.elapsed % 60)).padStart(2, '0');
    text(`TIME ${mm}:${ss}`, w - 234, 104, FONT, '#cfe0ea');

    // Bottom-left: attitude indicator, with the gauges in a column to its
    // right so nothing covers the ball.
    attitude(86, h - 92, 58, flight.pitch, flight.roll);
    panel(164, h - 206, 170, 30, 0.5);
    text(`THR ${Math.round(flight.throttle * 100)}%`, 176, h - 191, FONT_MED, '#ffffff');
    gauge(164, h - 168, 170, 'FUEL', flight.fuel / 100, '#2ee6a8', flight.fuel < 20);
    gauge(164, h - 114, 170, 'HULL', flight.hull / 100, '#4da3ff', flight.hull < 30);

    // Bottom-right: next ring + gear/flaps + wind.
    const target = mission.mode === 'rings' && !mission.finished
      ? `RING ${mission.ringIndex + 1} / ${mission.course.length}`
      : mission.mode === 'rings' ? 'COURSE COMPLETE' : 'RUNWAY HOME';
    panel(w - 246, h - 122, 232, 108, 0.55);
    text(target, w - 234, h - 104, FONT_MED, '#2ee6a8');
    text(`GEAR ${flight.gearDown ? 'DOWN' : 'UP'}   FLAPS ${flight.flaps ? 'ON' : 'OFF'}`, w - 234, h - 76, FONT, '#cfe0ea');
    text(`WIND ${wind >= 0 ? '+' : ''}${wind.toFixed(1)} M/S   CAM ${mode === 'cockpit' ? 'COCKPIT' : 'CHASE'}`, w - 234, h - 52, FONT, '#cfe0ea');
    text(`FPS ${fps}`, w - 234, h - 28, FONT, '#7d93a5');

    // Warnings, centre screen, impossible to miss.
    let warnY = h * 0.32;
    if (flight.fuel < 20 && flight.fuel > 0) {
      text('LOW FUEL — LAND AT THE RUNWAY', w / 2, warnY, FONT_MED, '#ff5a4e', 'center');
      warnY += 26;
    }
    if (flight.fuel === 0) {
      text('FUEL EMPTY — GLIDING', w / 2, warnY, FONT_MED, '#ff5a4e', 'center');
      warnY += 26;
    }
    if (flight.speed < 26 && flight.airborne) {
      text('STALL — NOSE DOWN, ADD POWER', w / 2, warnY, FONT_MED, '#ff5a4e', 'center');
      warnY += 26;
    }
    if (flight.y < 40 && flight.airborne && !isOverRunway(flight)) {
      text('TERRAIN — PULL UP', w / 2, warnY, FONT_MED, '#ffb02e', 'center');
    }

    // Mission message, under the compass.
    if (mission.message && time < mission.messageUntil) {
      text(mission.message, w / 2, 96, FONT_MED, '#ffffff', 'center');
    }
  }

  function isOverRunway(flight) {
    const r = { x: -140, z: 330, length: 620, width: 34 };
    return Math.abs(flight.z - r.z) < r.width && Math.abs(flight.x - r.x) < r.length / 2;
  }

  return { resize, draw };
}

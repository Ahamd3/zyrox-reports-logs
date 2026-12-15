"""Demo data for the Reports & Logs screen.

    python -m app.seed            # insert (skips anything already there)
    python -m app.seed --reset    # wipe the demo tables first

Run `alembic upgrade head` before this so the tables exist.
"""

from __future__ import annotations

import sys
from datetime import date, datetime, timedelta

from sqlalchemy import delete, func, select

from app.config import settings
from app.database import SessionLocal
from app.models import AuditEntry, Event, ReportDelivery, ReportFile, ScheduledReport
from app.reporting import generate_report, next_run_after, render_pdf
from app.timeutils import utcnow

# (minutes before now, severity, source, device, category, message, details)
EVENT_ROWS: list[tuple[int, str, str, str, str, str, str]] = [
    (6, "high", "192.168.1.45", "ENG-LAPTOP-14", "security", "Suspicious activity detected", "Outbound connection to a known C2 range; blocked by Firewall-Edge rule 41."),
    (18, "medium", "AP Hall 1", "AP-HALL1-01", "wireless", "AP load is high (92%)", "48 clients associated, 92% airtime used on channel 44."),
    (33, "low", "Server-01", "SRV-01", "system", "Scheduled backup completed", "Nightly incremental backup finished in 12m 04s, 41 GB."),
    (47, "low", "Core Switch", "CORE-SW-01", "network", "Link restored on Port Gi1/0/24", "Uplink to AP Hall 3 flapped for 4 seconds."),
    (61, "medium", "AP Hall 3", "AP-HALL3-02", "wireless", "Client count above threshold", "63 clients on one radio; steering policy applied."),
    (78, "low", "Firewall-Edge", "FW-EDGE-01", "network", "Rule set reloaded successfully", "Policy revision 218 committed."),
    (95, "high", "192.168.1.77", "DESK-LAB-07", "security", "Repeated failed logins (12 attempts)", "12 failed SSH attempts for user backup within 90 seconds."),
    (112, "low", "AP Hall 2", "AP-HALL2-01", "wireless", "Firmware check completed", "All 8 access points on 6.6.2."),
    (140, "medium", "Server-02", "SRV-02", "system", "Memory usage above 85%", "netmind-agent holding 6.1 GB of 8 GB."),
    (160, "low", "DNS-01", "DNS-01", "system", "Zone transfer completed", "AXFR to secondary finished cleanly."),
    (185, "low", "VPN-Gateway", "VPN-GW-01", "network", "Peer tunnel re-established", "Tunnel to branch 2 up after 32s outage."),
    (210, "medium", "Core Switch", "CORE-SW-01", "network", "Spanning-tree topology change", "Root bridge changed on VLAN 40."),
    (235, "low", "NAS-01", "NAS-01", "system", "Snapshot created (daily)", "Snapshot vol1@2026-12-15 kept for 7 days."),
    (260, "high", "10.0.4.19", "LAB-PC-03", "security", "Port scan detected from internal host", "1,024 ports probed on 10.0.4.0/24 in 12 seconds."),
    (290, "low", "AP Hall 1", "AP-HALL1-01", "wireless", "Channel plan applied", "Channel 44 -> 36 on 5 GHz radio."),
    (330, "medium", "Server-01", "SRV-01", "system", "Disk latency above threshold", "Average write latency 42 ms (baseline 9 ms)."),
    (370, "low", "Firewall-Edge", "FW-EDGE-01", "network", "Certificate renewed", "Wildcard certificate valid until 2027-12-14."),
    (410, "low", "Core Switch", "CORE-SW-01", "network", "Config backup uploaded", "Running config pushed to the config store."),
    (455, "medium", "AP Hall 3", "AP-HALL3-02", "wireless", "Roaming failures above 5%", "7.2% of roams failed during the last hour."),
    (500, "high", "192.168.1.45", "ENG-LAPTOP-14", "security", "Malware signature match (blocked)", "Signature Win.Trojan.Emotet-9 matched on an attachment."),
    (560, "low", "DNS-01", "DNS-01", "system", "Cache flushed after update", "Resolver cache cleared post-upgrade."),
    (620, "low", "Server-02", "SRV-02", "system", "Service restarted: netmind-agent", "Restart requested by the ops dashboard."),
    (700, "medium", "VPN-Gateway", "VPN-GW-01", "network", "Handshake retries elevated", "18 retries in 10 minutes from branch 2."),
    (790, "low", "NAS-01", "NAS-01", "system", "Replication to DR site finished", "1.4 TB replicated in 3h 11m."),
    (900, "low", "AP Hall 2", "AP-HALL2-01", "wireless", "Client steering event", "12 clients moved from 2.4 GHz to 5 GHz."),
    (1000, "high", "10.0.7.203", "KIOSK-02", "security", "Unauthorized device joined VLAN 40", "MAC not in the allow list; port shut by policy."),
    (1120, "medium", "Core Switch", "CORE-SW-01", "network", "Uplink errors above baseline", "CRC errors climbing on Gi1/0/12."),
    (1500, "low", "Server-01", "SRV-01", "system", "Patch window completed", "14 packages applied, reboot deferred."),
    (1620, "low", "Firewall-Edge", "FW-EDGE-01", "network", "Session table pruned", "18k idle sessions released."),
    (1740, "medium", "AP Hall 1", "AP-HALL1-01", "wireless", "Interference detected on channel 44", "Neighbour AP on the same channel at -62 dBm."),
    (1900, "low", "DNS-01", "DNS-01", "system", "Record set updated", "3 A records changed for the lab zone."),
    (2100, "high", "172.16.4.88", "PRINTER-FL3", "security", "C2 beacon pattern matched", "Periodic 60s callback to a flagged domain."),
    (2300, "low", "NAS-01", "NAS-01", "system", "Capacity check passed", "68% of 40 TB used."),
    (2500, "medium", "Server-02", "SRV-02", "system", "CPU sustained above 80%", "15-minute average at 83%."),
    (2700, "low", "VPN-Gateway", "VPN-GW-01", "network", "Client connected: eng-laptop-14", "Assigned 10.8.0.14."),
    (2900, "low", "AP Hall 3", "AP-HALL3-02", "wireless", "DFS channel switch", "Moved to channel 100 after radar detection."),
    (3200, "medium", "Core Switch", "CORE-SW-01", "network", "MAC flap on Gi1/0/12", "412 flaps in 5 minutes."),
    (3500, "high", "192.168.1.201", "FIN-PC-11", "security", "Brute-force lockout triggered", "Account locked after 20 failures."),
    (3900, "low", "Server-01", "SRV-01", "system", "Log rotation finished", "1.2 GB archived, 30-day retention."),
    (4300, "low", "Firewall-Edge", "FW-EDGE-01", "network", "Geo-block list refreshed", "18 new ranges blocked."),
    (4700, "medium", "AP Hall 2", "AP-HALL2-01", "wireless", "Retry rate above threshold", "22% retries on the 2.4 GHz radio."),
    (5200, "low", "DNS-01", "DNS-01", "system", "DNSSEC validation passed", "All zones validated."),
    (5700, "high", "10.0.9.6", "HR-LAPTOP-03", "security", "Data exfiltration heuristic fired", "620 MB uploaded to an unknown host after hours."),
    (6300, "low", "NAS-01", "NAS-01", "system", "Integrity scan clean", "No checksum mismatches."),
    (6900, "medium", "Server-02", "SRV-02", "system", "Connection pool near limit", "480 of 500 connections in use."),
    (7500, "low", "VPN-Gateway", "VPN-GW-01", "network", "Tunnel throughput normal", "Average 84 Mbps over 24h."),
    (8200, "low", "AP Hall 1", "AP-HALL1-01", "wireless", "Beacon interval tuned", "Beacon interval 100 ms -> 200 ms."),
    (8900, "medium", "Core Switch", "CORE-SW-01", "network", "Buffer drops on uplink", "0.4% drops during the backup window."),
    (9600, "high", "192.168.1.45", "ENG-LAPTOP-14", "security", "Lateral movement attempt blocked", "SMB probe to 6 hosts in 2 minutes."),
    (10200, "low", "Server-01", "SRV-01", "system", "Health probe passed", "All 6 checks green."),
    (10800, "medium", "AP Hall 3", "AP-HALL3-02", "wireless", "Client deauth storm", "94 deauth frames in 60 seconds."),
    (11400, "low", "Firewall-Edge", "FW-EDGE-01", "network", "NAT table rebuilt", "Rebuild took 340 ms."),
    (12000, "low", "DNS-01", "DNS-01", "system", "Upstream resolver switched", "Failover to secondary resolver."),
    (12600, "high", "10.0.2.14", "CAM-LOBBY-01", "security", "Camera stream blocked", "Unencrypted RTSP to an external address."),
    (13200, "medium", "Server-01", "SRV-01", "system", "Backup verification warning", "2 of 180 files could not be read."),
    (13800, "low", "AP Hall 2", "AP-HALL2-01", "wireless", "Guest network isolated", "VLAN 60 blocked from internal ranges."),
    (14400, "low", "Core Switch", "CORE-SW-01", "network", "Firmware staged", "Image copied to standby supervisor."),
    (15000, "medium", "VPN-Gateway", "VPN-GW-01", "network", "Certificate expiring in 21 days", "Renewal reminder raised."),
    (15600, "high", "192.168.1.99", "FIN-PC-04", "security", "Ransomware canary tripped", "Decoy file modified; host isolated."),
    (16200, "low", "NAS-01", "NAS-01", "system", "Firmware updated", "Array firmware 7.1.2 applied."),
]

# (minutes before now, actor, role, action, target, target_type, result, approved_by, ticket, ip, details)
AUDIT_ROWS: list[tuple[int, str, str, str, str, str, str, str, str, str, str]] = [
    (12, "mostafa.sayed", "Network Engineer", "Changed VLAN assignment", "Switch port Gi1/0/12", "switch port", "pending", "", "NET-214", "10.8.0.31", "Moved port from VLAN 40 to VLAN 60 for the guest kiosk."),
    (48, "ahmed.allaithy", "Network Engineer", "Updated firewall rule", "FW-EDGE-01 rule 41", "firewall rule", "approved", "sara.nabil", "NET-207", "10.8.0.14", "Narrowed the C2 block list to the new range."),
    (95, "sara.nabil", "Security Lead", "Rotated admin credentials", "Core switch admin account", "credential", "approved", "mostafa.sayed", "SEC-88", "10.8.0.9", "Quarterly rotation of the network admin password."),
    (140, "omar.hassan", "Helpdesk", "Granted VPN access", "user: eng-laptop-14", "account", "denied", "sara.nabil", "SEC-91", "10.8.0.22", "Request came without a manager approval; denied."),
    (190, "mostafa.sayed", "Network Engineer", "Restarted access point", "AP Hall 3", "access point", "approved", "ahmed.allaithy", "NET-209", "10.8.0.31", "AP was unresponsive after the DFS channel switch."),
    (260, "ahmed.allaithy", "Network Engineer", "Disabled unused switch port", "Core switch Gi1/0/24", "switch port", "approved", "mostafa.sayed", "NET-211", "10.8.0.14", "Port had no MAC learned for 30 days."),
    (340, "layla.fathy", "Auditor", "Exported audit log", "audit_log (last 30 days)", "data export", "approved", "sara.nabil", "AUD-12", "10.8.0.44", "Monthly compliance evidence pack."),
    (430, "omar.hassan", "Helpdesk", "Reset user password", "user: desk-lab-07", "account", "approved", "sara.nabil", "SEC-94", "10.8.0.22", "User locked out after 12 failed logins."),
    (560, "mostafa.sayed", "Network Engineer", "Changed DHCP scope", "VLAN 40 scope", "dhcp scope", "pending", "", "NET-216", "10.8.0.31", "Scope extended from /24 to /23 for the new lab."),
    (700, "sara.nabil", "Security Lead", "Blocked external IP range", "Firewall-Edge geo list", "firewall rule", "approved", "ahmed.allaithy", "SEC-96", "10.8.0.9", "18 ranges added after the exfiltration alert."),
    (860, "ahmed.allaithy", "Network Engineer", "Applied firmware update", "AP fleet (8 devices)", "access point", "approved", "mostafa.sayed", "NET-218", "10.8.0.14", "Rolling update to 6.6.2, no downtime reported."),
    (1050, "layla.fathy", "Auditor", "Reviewed pending changes", "audit_log queue", "review", "approved", "sara.nabil", "AUD-14", "10.8.0.44", "Cleared 4 pending items before the weekly report."),
    (1300, "omar.hassan", "Helpdesk", "Created guest Wi-Fi voucher", "guest network", "account", "denied", "sara.nabil", "SEC-99", "10.8.0.22", "Voucher request exceeded the daily quota."),
    (1600, "mostafa.sayed", "Network Engineer", "Restored config from backup", "Core switch", "device config", "approved", "ahmed.allaithy", "NET-221", "10.8.0.31", "Rolled back a bad ACL after the change window."),
    (1900, "ahmed.allaithy", "Network Engineer", "Scheduled report changes", "Reports & Logs scheduler", "configuration", "approved", "sara.nabil", "NET-223", "10.8.0.14", "Set the weekly security report to 09:00 on Mondays."),
    (2300, "sara.nabil", "Security Lead", "Revoked API key", "netmind-agent integration", "credential", "approved", "layla.fathy", "SEC-102", "10.8.0.9", "Key leaked in a screenshot; rotated immediately."),
]

# (name, report_type, cadence, hour, minute, weekday, recipients)
SCHEDULES = [
    ("Daily Network Report", "Network Summary", "daily", 8, 0, 0, "netops@zyrox.io"),
    ("Security Report", "Security Report", "weekly", 9, 0, 0, "security@zyrox.io, sara.nabil@zyrox.io"),
    ("Performance Report", "Performance Report", "weekly", 18, 0, 6, "netops@zyrox.io"),
    ("Executive Summary", "Audit Log", "monthly", 9, 0, 0, "leadership@zyrox.io"),
]


def wipe(db) -> None:
    for model in (ReportDelivery, ReportFile, ScheduledReport, AuditEntry, Event):
        db.execute(delete(model))
    db.commit()


def seed() -> None:
    now = utcnow()
    with SessionLocal() as db:
        if (db.scalar(select(func.count(Event.id))) or 0) > 0:
            print("Demo data already present; nothing to do. Use --reset to rebuild.")
            return

        for offset, severity, source, device, category, message, details in EVENT_ROWS:
            db.add(
                Event(
                    occurred_at=now - timedelta(minutes=offset),
                    severity=severity,
                    source=source,
                    device=device,
                    category=category,
                    message=message,
                    details=details,
                )
            )

        for row in AUDIT_ROWS:
            offset, actor, role, action, target, target_type, result, approver, ticket, ip, details = row
            occurred = now - timedelta(minutes=offset)
            db.add(
                AuditEntry(
                    occurred_at=occurred,
                    actor=actor,
                    actor_role=role,
                    action=action,
                    target=target,
                    target_type=target_type,
                    result=result,
                    approved_by=approver,
                    approved_at=occurred + timedelta(minutes=9) if result != "pending" else None,
                    ticket=ticket,
                    ip_address=ip,
                    details=details,
                )
            )

        for name, report_type, cadence, hour, minute, weekday, recipients in SCHEDULES:
            db.add(
                ScheduledReport(
                    name=name,
                    report_type=report_type,
                    cadence=cadence,
                    hour=hour,
                    minute=minute,
                    weekday=weekday,
                    recipients=recipients,
                    is_active=True,
                    next_run_at=next_run_after(cadence, hour, minute, weekday, now),
                )
            )
        db.commit()

        # Three earlier reports, so Recent Reports has real files to download.
        for days_ago, report_type in (
            (0, "Network Summary"),
            (1, "Security Report"),
            (2, "Performance Report"),
        ):
            day = (now - timedelta(days=days_ago)).date()
            stamp = now - timedelta(days=days_ago, minutes=4)
            report = generate_report(db, report_type, "daily", day, day, requested_by="admin@zyrox.io")
            pdf_bytes = render_pdf(db, report_type, day, day, stamp)
            (settings.report_dir / f"{report.id}-{report.filename}").write_bytes(pdf_bytes)
            report.generated_at = stamp
            report.size_bytes = len(pdf_bytes)
            db.commit()

        print(
            f"Seeded {len(EVENT_ROWS)} events, {len(AUDIT_ROWS)} audit entries, "
            f"{len(SCHEDULES)} schedules and 3 reports."
        )


if __name__ == "__main__":
    if "--reset" in sys.argv:
        with SessionLocal() as session:
            wipe(session)
        print("Demo tables cleared.")
    seed()

/**
 * Restore only outstanding work still backed by owner records. SQL uses the same UUIDs as the job contracts.
 * @stability unstable
 * @since 0.1.0
 */
export const inventory = `
CREATE VIEW envoyos_restore AS
SELECT jsonb_build_object('_tag','Timer','files','[]'::jsonb,'timer',
 jsonb_build_object('job','reminder.deliver','version',1,'key','reminder.'||r.id||'.'||r.waits,
 'input',jsonb_build_object('reminder',r.id,'wait',r.waits),
 'rule',jsonb_build_object('kind','once','at',floor(extract(epoch from coalesce(r.wake_at,r.at))*1000)::bigint),
 'misfire','catch_up_once','expiresAfterMs',3600000)) work
FROM reminders r JOIN accounts a ON a.user_id=r.user_id AND a.id=r.account_id
JOIN suggestions s ON s.user_id=r.user_id AND s.id=r.suggestion_id
WHERE r.status='pending' AND s.status='scheduled' AND a.archived_at IS NULL
UNION ALL
SELECT jsonb_build_object('_tag','Timer','files','[]'::jsonb,'timer',
 jsonb_build_object('job','capture.resume','version',1,'key','capture.resume.'||h.hour,
 'input',jsonb_build_object('hour',h.hour),'rule',jsonb_build_object('kind','once','at',(h.hour+2)*3600000),
 'misfire','catch_up_once','expiresAfterMs',86400000)) work
FROM (SELECT floor(extract(epoch from now())/3600)::bigint AS hour) h
WHERE EXISTS (SELECT FROM captures c WHERE c.status='stored')
UNION ALL
SELECT jsonb_build_object('_tag','Intent','id',o.id,'files','[]'::jsonb)
FROM job_outbox o CROSS JOIN LATERAL (SELECT o.request->'input' AS v) payload
WHERE o.run_id IS NULL AND o.due IS NOT NULL AND CASE o.job
 WHEN 'capture.parse' THEN EXISTS (SELECT FROM captures c WHERE c.user_id=o.owner_id AND c.id::text=v->>'capture' AND c.status='stored')
 WHEN 'capture.arm' THEN EXISTS (SELECT FROM captures c WHERE c.user_id=o.owner_id AND c.status='stored')
 WHEN 'capture.rebuild' THEN EXISTS (SELECT FROM rebuilds b WHERE b.user_id=o.owner_id AND b.id::text=v->>'rebuild' AND b.status='running' AND b.done::text=v->>'start')
 WHEN 'capture.restore' THEN EXISTS (SELECT FROM rebuilds b WHERE b.user_id=o.owner_id AND b.id::text=v->>'rebuild' AND b.status='running' AND b.kind='restore')
 WHEN 'media.copy' THEN EXISTS (SELECT FROM posts p JOIN accounts a ON a.user_id=p.user_id AND a.x_user_id=p.author_x_user_id
 WHERE p.user_id=o.owner_id AND p.x_post_id=v->>'post' AND a.archived_at IS NULL AND a.verified_at IS NOT NULL AND p.deleted_at IS NULL)
 WHEN 'window.open' THEN EXISTS (SELECT FROM reply_windows w WHERE w.user_id=o.owner_id AND w.account_id::text=v->>'account' AND w.post_id=v->>'post' AND w.decision IS NULL)
 WHEN 'match.judge' THEN EXISTS (SELECT FROM suggestions s WHERE s.user_id=o.owner_id AND s.match IS NOT NULL
 AND s.id::text IN (SELECT jsonb_array_elements_text(v->'suggestions')))
 WHEN 'drift.triage' THEN EXISTS (SELECT FROM notification_log n WHERE n.user_id=o.owner_id AND n.key=v->>'key')
 WHEN 'reminder.arm' THEN EXISTS (SELECT FROM reminders r WHERE r.user_id=o.owner_id AND r.id::text=v->>'reminder' AND r.waits::text=v->>'wait' AND r.status='pending')
 ELSE false END`

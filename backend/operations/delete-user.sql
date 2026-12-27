-- まとめた後の端末にも、まとめる前の記録IDが残っていることがある。その ID だけを消すと、まとめた先の記録が残る。
DELETE FROM users
WHERE id = (SELECT COALESCE(merged_into, id) FROM users WHERE id = '{id}')
RETURNING id;

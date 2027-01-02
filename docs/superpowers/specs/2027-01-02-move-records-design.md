# 12'lik hamle rekoru — tasarım

**Neden:** Sonsuz modda 12 renge (aşama 17) ulaşınca tahta da limit de sabitleniyor, oyuncu hedefsiz kalıyor. Hedef "daha büyük tahta"dan "daha az hamle"ye döner.

**Kapsam**
- 12 renkli biten her sonsuz tahta ve rekor denemesi hamle sayısıyla listeye girer: en iyi 10, yalnızca cihazda.
- HUD'da `🎯 Rekor N`; geçilince söner, koşu bitmez, hamle limiti değişmez. Rekor yokken hedef, playtest eğrisinden gelen tahmini skor (263).
- Bitişte rekor kutlaması ve +50 coin, değilse rekora kalan fark ve sıra.
- **12'lik Rekor:** 12 renge bir kez ulaşınca menüde açılan doğrudan giriş. Puanı koşuya, toplam puana ve haftalık lige yazılmaz.

**Yaklaşımlar:** (A, seçilen) koşu içi + doğrudan giriş; (B) yalnızca koşu içi — her deneme için 16 aşama gerektiriyordu.

**Uygulama kararları**
- Denemede hamle limiti yok, geri alma sonsuz moddaki gibi 3 (skorlar karşılaştırılabilir kalsın).
- "Yeni tahta" aynı tahtayı tekrarlatmaz; ezberlenen tahta rekoru anlamsızlaştırır.
- Yarım kalan deneme kaydedilir, karttan devam edilir; bekleyen sonsuz koşuya dokunmaz.
- Eşit skor rekor sayılmaz.

**Kapsam dışı:** online tablo, hamle hamle kayıt/tekrar izleme.

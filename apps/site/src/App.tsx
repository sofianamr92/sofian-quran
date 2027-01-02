const cards = [
    {
        title: 'قالب جاهز في دقيقة',
        body: 'صورة، اسم السورة، رقم الآيات، اسم القارئ — والفيديو يطلع بجودة 720×1280.',
    },
    {
        title: 'ناقل صوت حقيقي',
        body: 'أربع أشكال للناقل بتتحرك مع التلاوة نفسها، مش مؤثر ثابت.',
    },
    {
        title: 'من غير علامة مائية',
        body: 'كل حاجة تعدّلها، والملف ينزل من المتصفح على طول.',
    },
];

export function App() {
    return (
        <main className="sq-site">
            <div className="sq-arch" aria-hidden>
                <div className="sq-bars">
                    <span style={{ height: 16 }} />
                    <span style={{ height: 32 }} />
                    <span style={{ height: 44 }} />
                    <span style={{ height: 26 }} />
                    <span style={{ height: 12 }} />
                </div>
            </div>
            <h1 className="sq-title">سفيان قرآن</h1>
            <p className="sq-lede">
                استوديو يعمل في المتصفح لصناعة فيديوهات قرآنية قصيرة: تختار الصورة والتلاوة والنص، وتخرج الفيديو جاهز
                للنشر. مفيش تسجيل شاشة، ومفيش برامج مونتاج.
            </p>
            <div className="sq-cards">
                {cards.map((card) => (
                    <section className="sq-card" key={card.title}>
                        <h2>{card.title}</h2>
                        <p>{card.body}</p>
                    </section>
                ))}
            </div>
            <p className="sq-foot">الصفحة دي بتتبني مع الاستوديو — المرحلة الأولى.</p>
        </main>
    );
}

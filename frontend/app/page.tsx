import Link from 'next/link';

export default function Home() {
    return (
        <main className="blank">
            <h1>Resolve</h1>
            <Link className="primary" href="/complaints">
                เปิดข้อร้องเรียน
            </Link>
        </main>
    );
}

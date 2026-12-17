import React from 'react';
import { Link } from 'react-router-dom';

export const NotFound: React.FC = () => {
  return (
    <div className="page">
      <div className="page-head">
        <h1 className="title">找不到頁面</h1>
      </div>
      <section className="panel">
        <div className="empty-box">
          <p className="sub-note">此路徑不存在或已被移除。</p>
          <Link to="/" className="btn">
            返回首頁
          </Link>
        </div>
      </section>
    </div>
  );
};

export default NotFound;

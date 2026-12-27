import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { followUser, getPublicProfile } from '../api';
import ProductCard from '../components/ProductCard';

export default function SellerProfile() {
  const { id } = useParams();
  const token = localStorage.getItem('fm_token');
  const [profile, setProfile] = useState(null);
  const [products, setProducts] = useState([]);
  const [following, setFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getPublicProfile(id).then(data => {
      if (!data.user) throw new Error(data.message || 'Seller profile not found.');
      if (active) {
        setProfile(data.user);
        setProducts(data.products || []);
        setFollowing(Boolean(data.user.isFollowing));
      }
    }).catch(err => { if (active) setError(err.message || 'Unable to load this profile.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  async function toggleFollow() {
    if (!token) { window.location.assign('/login'); return; }
    setBusy(true);
    try {
      const result = await followUser(id, token);
      if (!result.message) {
        setFollowing(Boolean(result.following));
        setProfile(current => ({ ...current, followerCount: result.followerCount }));
      } else setError(result.message);
    } catch (err) { setError(err.message || 'Could not update follow status.'); }
    finally { setBusy(false); }
  }

  if (loading) return <div className="page-shell">Loading farmer profile…</div>;
  if (error || !profile) return <div className="page-shell"><p role="alert">{error || 'Profile unavailable.'}</p><Link to="/market">Back to marketplace</Link></div>;

  return <div className="page-shell seller-profile-page">
    <section className="seller-profile-hero">
      <div className="seller-profile-avatar">{profile.profilePhoto ? <img src={profile.profilePhoto} alt={profile.name} /> : <span>{profile.name?.slice(0,1)?.toUpperCase() || 'F'}</span>}</div>
      <div className="seller-profile-copy">
        <p className="section-kicker">{profile.role === 'farmer' ? 'Farmer profile' : profile.role === 'buyer' ? 'Buyer profile' : profile.role === 'transporter' ? 'Transporter profile' : 'Seller profile'}</p>
        <h1>{profile.name}</h1>
        <p>{[profile.location?.town, profile.location?.district, profile.location?.province].filter(Boolean).join(', ') || 'Location not listed'}</p>
        <div className="seller-verification-badges">
          {profile.isIdVerified && <span>ID verified</span>}
          {profile.isFarmVerified && <span>Farm verified</span>}
          {profile.isTopSeller && <span>Top seller</span>}
        </div>
        {profile.bio && <p className="seller-profile-bio">{profile.bio}</p>}
      </div>
      {['farmer','marketeer'].includes(profile.role) && <button type="button" className="btn-primary" onClick={toggleFollow} disabled={busy}>{busy ? 'Saving…' : following ? 'Following' : 'Follow farmer'}</button>}
    </section>
    <div className="seller-profile-stats"><div><strong>{profile.followerCount || 0}</strong><span>Followers</span></div><div><strong>{profile.totalLikes || 0}</strong><span>Product likes</span></div><div><strong>{Number(profile.rating || 0).toFixed(1)} ★</strong><span>Rating</span></div><div><strong>{profile.completedTransactions || 0}</strong><span>Completed orders</span></div></div>
    {['farmer','marketeer'].includes(profile.role) ? <section className="seller-profile-listings"><div className="catalog-heading-row"><div><p className="section-kicker">From this seller</p><h2 className="catalog-title">Available listings</h2></div></div>{products.length ? <div className="product-grid">{products.map(product => <ProductCard key={product._id} product={{ ...product, seller: { ...profile, _id: id } }} />)}</div> : <p>This seller has no available listings yet.</p>}</section> : <section className="seller-profile-listings"><p className="section-kicker">OFM community member</p><p>This public profile shows only information the member has chosen to share.</p></section>}
  </div>;
}

import React from 'react'
export default class ErrorBoundary extends React.Component {
  constructor(props){super(props);this.state={failed:false}}
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(error){console.error('Erreur interface MiamPlan:',error)}
  render(){if(this.state.failed)return <main style={{minHeight:'100vh',display:'grid',placeItems:'center',padding:24,textAlign:'center'}}><div><h1>Une erreur est survenue</h1><p>La page n’a pas pu être affichée. Réessayez.</p><button onClick={()=>window.location.assign('/')}>Retour à l’accueil</button></div></main>;return this.props.children}
}

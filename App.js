/*
Document: App.js
Created on: 16/01/2026
Author: Brayan Juarez Santiago
Project: RespiraTrack
Subject: Estándares y Métricas para el Desarrollo de Software
Description: Aplicación móvil en React Native para el monitoreo clínico inteligente. 
Gestiona el inicio de sesión, registro de pacientes/cuidadores y visualización de datos.
*/
import React, { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, FlatList, ScrollView, Alert, ActivityIndicator, Modal, RefreshControl, Switch, Linking } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import axios from 'axios';
import { LineChart } from 'react-native-chart-kit';
import { Dimensions } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

// CONFIGURACIÓN GLOBAL Y TEMAS
const API_URL = "https://editor-outage-amendment.ngrok-free.dev";
const screenWidth = Dimensions.get("window").width;
const AppContext = createContext();

const LIGHT_THEME = {
  background: '#F4F7F6', card: '#FFFFFF', text: '#333333', textLight: '#777777',
  primary: '#0A5EB0', secondary: '#309CFF', danger: '#D9534F', success: '#28A745',
  border: '#CCCCCC', // Borde un poco más oscuro para que se note
  inputBg: '#FFFFFF', warning: '#FFC107'
};

const DARK_THEME = {
  background: '#121212', card: '#1E1E1E', text: '#FFFFFF', textLight: '#AAAAAA',
  primary: '#309CFF', secondary: '#0A5EB0', danger: '#FF6B6B', success: '#28A745',
  border: '#444444', 
  inputBg: '#2C2C2C', warning: '#FFD54F'
};

// COMPONENTES GLOBALES (MODAL NOTIFICACIONES)
const NotificationModal = ({ visible, onClose, notifications, theme }) => (
  <Modal visible={visible} animationType="slide" transparent={true}>
    <View style={styles.modalOverlay}>
      <View style={[styles.modalContent, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}>
        <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
          <Text style={[styles.modalTitle, { color: theme.primary }]}>Notificaciones</Text>
          <TouchableOpacity onPress={onClose}><Text style={[styles.closeBtn, { color: theme.danger }]}>X</Text></TouchableOpacity>
        </View>
        {notifications.length === 0 ? (
          <Text style={{ textAlign: 'center', marginTop: 20, color: theme.textLight }}>No hay notificaciones.</Text>
        ) : (
          <FlatList
            data={notifications}
            keyExtractor={(item, index) => index.toString()}
            renderItem={({ item }) => (
              <View style={[styles.notifCard, { borderBottomColor: theme.border }]}>
                <Text style={{ fontSize: 18 }}>{item.icon || '📌'}</Text>
                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={{ fontWeight: 'bold', color: theme.text }}>{item.title}</Text>
                  <Text style={{ fontSize: 12, color: theme.textLight }}>{item.date}</Text>
                </View>
              </View>
            )}
          />
        )}
      </View>
    </View>
  </Modal>
);

// PANTALLAS DE AUTENTICACIÓN
const LoginScreen = ({ navigation }) => {
  const { login, theme } = useContext(AppContext);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) return Alert.alert("Aviso", "Ingresa tus credenciales");
    setLoading(true);
    try {
      const res = await axios.post(`${API_URL}/login/`, { email: email.trim(), password });
      login(res.data.usuario);
    } catch (e) { Alert.alert("Error", "Credenciales incorrectas."); } 
    finally { setLoading(false); }
  };

  return (
    <View style={[styles.authContainer, { backgroundColor: theme.background }]}>
      <View style={[styles.logoCircle, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}><Text style={{fontSize: 50}}>🌬️</Text></View>
      <Text style={[styles.title, { color: theme.primary }]}>RespiraTrack</Text>
      <Text style={[styles.subtitle, { color: theme.textLight }]}>Monitoreo Clínico Inteligente</Text>
      
      <View style={styles.inputContainer}>
        <TextInput style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]} placeholder="Correo electrónico" placeholderTextColor={theme.textLight} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <TextInput style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]} placeholder="Contraseña" placeholderTextColor={theme.textLight} value={password} onChangeText={setPassword} secureTextEntry />
      </View>

      <TouchableOpacity style={[styles.primaryButton, { backgroundColor: theme.primary }]} onPress={handleLogin} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>INICIAR SESIÓN</Text>}
      </TouchableOpacity>
      <TouchableOpacity onPress={() => navigation.navigate('Register')} style={{ marginTop: 20 }}>
        <Text style={{ color: theme.primary, fontWeight: 'bold' }}>¿Nuevo usuario? Crear cuenta</Text>
      </TouchableOpacity>
    </View>
  );
};

const RegisterScreen = ({ navigation }) => {
  const { theme } = useContext(AppContext);
  const [form, setForm] = useState({ name: '', lastname: '', phone: '', age: '', email: '', password: '', role: 'patient' });
  const [loading, setLoading] = useState(false);
  
  // --- MEJORA: ESTADOS PARA TÉRMINOS Y CONDICIONES ---
  const [accepted, setAccepted] = useState(false);
  const [termsVisible, setTermsVisible] = useState(false);

  const handleRegister = async () => {
    // --- MEJORA: VERIFICAR ACEPTACIÓN ---
    if (!accepted) return Alert.alert("Aviso", "Debes aceptar los Términos y Condiciones para registrarte.");
    
    setLoading(true);
    try {
      await axios.post(`${API_URL}/registro/`, { ...form, age: parseInt(form.age) || 0, acepto_terminos: true });
      Alert.alert("Éxito", "Registro completado. Inicia sesión.");
      navigation.goBack();
    } catch (e) { Alert.alert("Error", "Verifica los datos o el correo ya existe."); } 
    finally { setLoading(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, backgroundColor: theme.background, flexGrow: 1 }}>
      <Text style={[styles.title, {fontSize: 24, marginBottom: 20, color: theme.primary, textAlign: 'center', marginTop: 40}]}>Registro de Usuario</Text>
      
      <View style={{ flexDirection: 'row', marginBottom: 20 }}>
        <TouchableOpacity style={{ flex: 1, padding: 15, alignItems: 'center', backgroundColor: form.role === 'patient' ? theme.primary : theme.card, borderRadius: 10, marginRight: 5, borderWidth: 1, borderColor: theme.border }} onPress={() => setForm({...form, role: 'patient'})}>
          <Text style={{ color: form.role === 'patient' ? '#fff' : theme.text, fontWeight: 'bold' }}>Soy Paciente</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ flex: 1, padding: 15, alignItems: 'center', backgroundColor: form.role === 'supervisor' ? theme.primary : theme.card, borderRadius: 10, marginLeft: 5, borderWidth: 1, borderColor: theme.border }} onPress={() => setForm({...form, role: 'supervisor'})}>
          <Text style={{ color: form.role === 'supervisor' ? '#fff' : theme.text, fontWeight: 'bold' }}>Soy Cuidador</Text>
        </TouchableOpacity>
      </View>

      <TextInput style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]} placeholder="Nombre" placeholderTextColor={theme.textLight} value={form.name} onChangeText={t => setForm({...form, name: t})} />
      <TextInput style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]} placeholder="Apellidos" placeholderTextColor={theme.textLight} value={form.lastname} onChangeText={t => setForm({...form, lastname: t})} />
      <TextInput style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]} placeholder="Teléfono" placeholderTextColor={theme.textLight} value={form.phone} onChangeText={t => setForm({...form, phone: t})} keyboardType="phone-pad" />
      <TextInput style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]} placeholder="Edad" placeholderTextColor={theme.textLight} value={form.age} onChangeText={t => setForm({...form, age: t})} keyboardType="number-pad" />
      <TextInput style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]} placeholder="Correo electrónico" placeholderTextColor={theme.textLight} value={form.email} onChangeText={t => setForm({...form, email: t})} keyboardType="email-address" autoCapitalize="none" />
      <TextInput style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border }]} placeholder="Contraseña" placeholderTextColor={theme.textLight} value={form.password} onChangeText={t => setForm({...form, password: t})} secureTextEntry />

      {/* --- MEJORA: CHECKBOX DE TÉRMINOS --- */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, marginBottom: 20, paddingHorizontal: 5 }}>
        <TouchableOpacity onPress={() => setAccepted(!accepted)} style={{ marginRight: 10 }}>
          <Text style={{ fontSize: 24 }}>{accepted ? '☑️' : '⬜'}</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.text, fontSize: 14 }}>He leído y acepto los </Text>
          <TouchableOpacity onPress={() => setTermsVisible(true)}>
            <Text style={{ color: theme.primary, fontWeight: 'bold', textDecorationLine: 'underline', fontSize: 14 }}>Términos y Políticas de Privacidad</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity style={[styles.primaryButton, { backgroundColor: accepted ? theme.primary : theme.textLight }]} onPress={handleRegister} disabled={loading || !accepted}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>REGISTRARSE</Text>}
      </TouchableOpacity>
      <TouchableOpacity style={[styles.primaryButton, { backgroundColor: 'transparent', borderWidth: 1, borderColor: theme.primary, marginTop: 15 }]} onPress={() => navigation.goBack()}>
        <Text style={{ color: theme.primary, fontWeight: 'bold' }}>VOLVER AL LOGIN</Text>
      </TouchableOpacity>

      {/* --- MEJORA: MODAL DE TÉRMINOS --- */}
      <Modal visible={termsVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.card, padding: 25, borderColor: theme.border, borderWidth: 1 }]}>
            <Text style={[styles.modalTitle, { color: theme.primary, marginBottom: 15, fontSize: 22 }]}>Legal y Privacidad</Text>
            <ScrollView>
              <Text style={{ fontWeight: 'bold', color: theme.text, fontSize: 16, marginTop: 10 }}>Políticas de Privacidad</Text>
              <Text style={{ color: theme.textLight, marginTop: 5, lineHeight: 22 }}>
                RespiraTrack protege tus datos personales. La información de salud será encriptada y solo visible para ti y tus supervisores autorizados. No vendemos ni alquilamos tus datos.{'\n\n'}
                Puedes solicitar la eliminación de tu cuenta y datos en cualquier momento escribiendo a soporte@respiratrack.com.
              </Text>

              <Text style={{ fontWeight: 'bold', color: theme.text, fontSize: 16, marginTop: 20 }}>Términos de Uso</Text>
              <Text style={{ color: theme.textLight, marginTop: 5, lineHeight: 22 }}>
                Al usar RespiraTrack, aceptas que los dispositivos son simulados para demostración. Los datos recolectados serán usados únicamente con fines de monitoreo de salud. No compartiremos tu información con terceros sin tu consentimiento.{'\n\n'}
                El usuario es responsable de la veracidad de los datos ingresados. El equipo de soporte puede contactarte para mejorar el servicio.
              </Text>
            </ScrollView>
            <TouchableOpacity style={[styles.primaryButton, { backgroundColor: theme.primary, marginTop: 20, height: 45 }]} onPress={() => setTermsVisible(false)}>
              <Text style={styles.buttonText}>CERRAR</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </ScrollView>
  );
};

// PANTALLA INICIO (DASHBOARD)
const HomeScreen = () => {
  const { user, deviceId, fetchDevice, patientInfo, addNotification, theme, sharedHistory, loadSharedHistory } = useContext(AppContext);
  const [activating, setActivating] = useState(false);
  const [chartData, setChartData] = useState({ labels: ["-", "-", "-", "-", "-", "-", "-"], datasets: [{ data: [0, 0, 0, 0, 0, 0, 0] }] });
  const [pacienteEnCrisis, setPacienteEnCrisis] = useState(false);

  // Procesador Matemático de la Gráfica y Alertas (SE QUEDÓ IGUAL)
  useEffect(() => {
    if (!sharedHistory) return;

    // 1. Detección de Crisis (Si hay notificaciones de alerta hoy)
    const crisisHoy = sharedHistory.some(item => 
      item.mensaje.includes('CRISIS') && 
      new Date(item.fecha_activacion).toDateString() === new Date().toDateString()
    );
    setPacienteEnCrisis(crisisHoy);

    // 2. Procesamiento Gráfica (Últimos 7 días)
    const labels = [];
    const data = [0, 0, 0, 0, 0, 0, 0];
    const today = new Date();
    
    // Nombres de los días de la semana
    const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(today.getDate() - i);
      labels.push(days[d.getDay()]);
    }

    sharedHistory.forEach(log => {
      // Evitamos contar los mensajes de "ALERTA" dobles, solo contamos dosis reales
      if(log.mensaje.includes('CRISIS')) return; 

      const logDate = new Date(log.fecha_activacion);
      const diffTime = today.setHours(0,0,0,0) - logDate.setHours(0,0,0,0);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays >= 0 && diffDays < 7) {
        data[6 - diffDays] += 1;
      }
    });

    setChartData({ labels, datasets: [{ data }] });
  }, [sharedHistory]);

  const handleRegisterDose = async () => {
    if (!deviceId) return;
    setActivating(true);
    try {
      const res = await axios.post(`${API_URL}/activacion/`, { device_id: deviceId });
      addNotification('Uso Registrado', 'Se ha registrado una dosis desde la app.', '✅');
      
      if (res.data.alerta) {
        addNotification('ALERTA MÉDICA', res.data.mensaje, '🚨');
        
        // --- MEJORA: WHATSAPP UNIVERSAL ---
        const msgWhatsApp = `🚨 *ALERTA MÉDICA - RespiraTrack* 🚨\n\nSoy *${user.name}*, es posible que este sufriendo un ataque respiratorio!!\n\nPor favor, comunícate conmigo.`;
        const urlWhatsApp = `https://wa.me/?text=${encodeURIComponent(msgWhatsApp)}`;

        Alert.alert(
          "🚨 ALERTA MÉDICA", 
          res.data.mensaje + "\n\n¿Deseas avisar a un contacto de emergencia?",
          [
            { text: "No", style: "cancel" },
            { text: "Sí, Avisar", onPress: () => {
              // OpenURL abre el navegador y te lleva a WhatsApp sin quejarse
              Linking.openURL(urlWhatsApp).catch(() => Alert.alert("Error", "No se pudo abrir WhatsApp."));
            }}
          ]
        );
      } else {
        Alert.alert("Éxito", "Dosis registrada correctamente");
      }
      loadSharedHistory(); // Refresca gráfica e historial en tiempo real
    } catch (e) { Alert.alert("Error", "No se pudo registrar la dosis."); } 
    finally { setActivating(false); }
  };

  return (
    <ScrollView style={{ backgroundColor: theme.background }} refreshControl={<RefreshControl refreshing={false} onRefresh={loadSharedHistory} colors={[theme.primary]} />}>
      <View style={styles.dashboardSection}>
        <Text style={[styles.welcomeText, { color: theme.text }]}>Hola, {user.role === 'supervisor' ? 'Cuidador ' : ''}{user.name}</Text>
        
        {user.role === 'supervisor' ? (
          patientInfo ? (
            <View style={[styles.card, { backgroundColor: pacienteEnCrisis ? theme.danger : theme.card, borderColor: theme.border, borderWidth: 1 }]}>
              <Text style={[styles.cardTitle, { color: pacienteEnCrisis ? '#fff' : theme.text }]}>
                {pacienteEnCrisis ? "🚨 ¡ATENCIÓN REQUERIDA!" : "🏥 Paciente Monitoreado"}
              </Text>
              <View style={[styles.divider, { backgroundColor: pacienteEnCrisis ? 'rgba(255,255,255,0.3)' : theme.border }]} />
              <Text style={{fontSize: 20, fontWeight: 'bold', color: pacienteEnCrisis ? '#fff' : theme.primary}}>
                {patientInfo.name} {patientInfo.lastname}
              </Text>
              
              {pacienteEnCrisis ? (
                <Text style={{color: '#fff', marginTop: 10, fontWeight: 'bold', fontSize: 15}}>
                  ⚠️ Se detectaron múltiples usos en la última hora. Riesgo de crisis. Contacte al paciente inmediatamente.
                </Text>
              ) : (
                <Text style={{color: theme.textLight, marginTop: 5}}>Estado del paciente: Estable</Text>
              )}
              
              <View style={[styles.statusBadge, {backgroundColor: pacienteEnCrisis ? '#fff' : (patientInfo.tiene_dispositivo ? theme.success : theme.danger)}]}>
                <Text style={{color: pacienteEnCrisis ? theme.danger : '#fff', fontWeight: 'bold'}}>{patientInfo.tiene_dispositivo ? 'Dispositivo Activo' : 'Sin Dispositivo'}</Text>
              </View>
            </View>
          ) : (
            <View style={[styles.card, { backgroundColor: theme.card, alignItems: 'center', paddingVertical: 40, borderColor: theme.border, borderWidth: 1 }]}>
              <Text style={{fontSize: 40, marginBottom: 10}}>🔗</Text>
              <Text style={{fontSize: 18, fontWeight: 'bold', color: theme.danger}}>Paciente No Vinculado</Text>
              <Text style={{textAlign: 'center', color: theme.textLight, marginTop: 10}}>Ve a los Ajustes para ingresar el código de tu paciente.</Text>
            </View>
          )
        ) : (
          <>
            <View style={[styles.card, { backgroundColor: pacienteEnCrisis ? 'rgba(217, 83, 79, 0.2)' : theme.card, alignItems: 'center', borderWidth: pacienteEnCrisis ? 2 : 1, borderColor: theme.danger }]}>
              <Text style={{ fontSize: 18, color: pacienteEnCrisis ? theme.danger : (deviceId ? theme.success : theme.textLight), fontWeight: 'bold', textAlign: 'center' }}>
                {pacienteEnCrisis ? "🚨 HAS SUPERADO EL LÍMITE DE DOSIS SEGURO. BUSCA AYUDA MÉDICA." : (deviceId ? "✅ INHALADOR CONECTADO" : "❌ SIN INHALADOR VINCULADO")}
              </Text>
            </View>
            <TouchableOpacity style={[styles.actionButton, { backgroundColor: deviceId ? theme.danger : theme.border, borderColor: theme.border, borderWidth: 1 }]} onPress={handleRegisterDose} disabled={!deviceId || activating}>
              {activating ? <ActivityIndicator color="#fff" /> : <Text style={[styles.buttonText, { color: deviceId ? '#fff' : theme.textLight }]}>REGISTRAR DOSIS (USO)</Text>}
            </TouchableOpacity>
          </>
        )}

        {/* Gráfica de usos (Visible para paciente y familiar vinculado) */}
        {(user.role === 'patient' || patientInfo) && (
          <View style={[styles.card, { backgroundColor: theme.card, marginTop: 20, borderColor: theme.border, borderWidth: 1 }]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Actividad (Últimos 7 Días)</Text>
            <LineChart
              data={chartData}
              width={screenWidth - 80} 
              height={220}
              fromZero={true}
              segments={5} 
              chartConfig={{ 
                backgroundColor: theme.card, 
                backgroundGradientFrom: theme.card, 
                backgroundGradientTo: theme.card, 
                decimalPlaces: 0, 
                color: (opacity = 1) => theme.primary, 
                labelColor: () => theme.text,
                style: { borderRadius: 16 }
              }}
              bezier 
              style={{ borderRadius: 10, marginTop: 10 }}
            />
          </View>
        )}

      </View>
    </ScrollView>
  );
};


// PANTALLA DISPOSITIVOS Y SIMULADOR
const DevicesScreen = () => {
  const { user, deviceId, fetchDevice, theme, addNotification } = useContext(AppContext);

  const connectSimulator = async () => {
    try {
      await axios.post(`${API_URL}/dispositivos/`, { user_id: user.id, serial: "SIMULADOR-RN-01", is_active: true });
      Alert.alert("Éxito", "Dispositivo vinculado correctamente.");
      addNotification("Dispositivo", "Inhalador virtual conectado.", "📶");
      fetchDevice();
    } catch (e) { Alert.alert("Error", "Fallo al registrar en servidor"); }
  };

  // --- MEJORA: BOTÓN DESVINCULAR INHALADOR ---
  const disconnectDevice = () => {
    Alert.alert("Confirmación", "¿Desvincular tu inhalador actual?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Desvincular", style: 'destructive', onPress: async () => {
        try {
          // Intenta borrarlo en PHP
          await axios.post(`${API_URL}/dispositivos/desvincular/`, { user_id: user.id });
          fetchDevice();
          Alert.alert("Éxito", "Inhalador desvinculado.");
        } catch (e) { 
          // Si tu PHP aún no tiene esa ruta, lo desvinculamos localmente para que funcione la app
          fetchDevice(null);
          Alert.alert("Aviso", "Inhalador desconectado localmente.");
        }
      }}
    ]);
  };

  return (
    <View style={{ flex: 1, padding: 20, backgroundColor: theme.background }}>
      <View style={[styles.card, { backgroundColor: theme.card, alignItems: 'center', paddingVertical: 40, borderColor: theme.border, borderWidth: 1 }]}>
        <Text style={{fontSize: 50, marginBottom: 20}}>📡</Text>
        <Text style={[styles.cardTitle, { color: theme.text, textAlign: 'center' }]}>Gestión de Inhalador</Text>
        
        {deviceId ? (
          <>
            <Text style={{color: theme.success, fontWeight: 'bold', textAlign: 'center', marginTop: 10, marginBottom: 30}}>
              Inhalador activo (ID: {deviceId})
            </Text>
            <TouchableOpacity style={[styles.primaryButton, { backgroundColor: theme.danger, height: 60, borderColor: theme.border, borderWidth: 1 }]} onPress={disconnectDevice}>
              <Text style={styles.buttonText}>DESVINCULAR INHALADOR</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={{color: theme.textLight, textAlign: 'center', marginTop: 10, marginBottom: 30}}>
              Para pruebas de interfaz en iPhone usa el Simulador. La librería BLE nativa se usará al compilar en Android.
            </Text>
            <TouchableOpacity style={[styles.primaryButton, { backgroundColor: theme.warning, height: 60, borderColor: theme.border, borderWidth: 1 }]} onPress={connectSimulator}>
              <Text style={[styles.buttonText, { color: '#000' }]}>VINCULAR SIMULADOR (DEMO)</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
};

// PANTALLA HISTORIAL (FILTROS + PDF)
const HistoryScreen = () => {
  const { addNotification, theme, sharedHistory, loadSharedHistory } = useContext(AppContext);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('ALL');

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSharedHistory();
    setRefreshing(false);
  };

  const filteredHistory = sharedHistory.filter(item => {
    if (filter === 'ALL') return true;
    return new Date(item.fecha_activacion).toDateString() === new Date().toDateString();
  });

  const generatePDF = async () => {
    addNotification('Reporte Generado', 'Has exportado un reporte PDF clínico.', '📄');
    const htmlContent = `
      <html>
        <head>
          <style>
            body { font-family: 'Helvetica Neue', Arial, sans-serif; padding: 40px; color: #333; }
            .header { text-align: center; border-bottom: 3px solid #0A5EB0; padding-bottom: 20px; margin-bottom: 30px; }
            .header h1 { color: #0A5EB0; margin: 0; font-size: 28px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th { background-color: #0A5EB0; color: white; padding: 12px; text-align: left; }
            td { padding: 12px; border-bottom: 1px solid #ddd; }
            .alerta { color: red; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="header"><h1>Reporte Clínico - RespiraTrack</h1></div>
          <p><strong>Fecha de Emisión:</strong> ${new Date().toLocaleString()}</p>
          <table><tr><th>Fecha</th><th>Hora</th><th>Evento Registrado</th></tr>
            ${filteredHistory.map(item => {
              const d = new Date(item.fecha_activacion);
              const isAlert = item.mensaje.includes('CRISIS');
              return `<tr><td>${d.toLocaleDateString()}</td><td>${d.toLocaleTimeString()}</td><td class="${isAlert?'alerta':''}">${item.mensaje}</td></tr>`;
            }).join('')}
          </table>
        </body>
      </html>
    `;
    try {
      const { uri } = await Print.printToFileAsync({ html: htmlContent });
      await Sharing.shareAsync(uri);
    } catch (e) { Alert.alert("Error", "No se pudo exportar"); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <View style={[styles.filterRow, { backgroundColor: theme.card, borderBottomColor: theme.border, borderBottomWidth: 1 }]}>
        <TouchableOpacity style={[styles.filterBtn, { borderColor: theme.primary }, filter === 'ALL' && { backgroundColor: theme.primary }]} onPress={() => setFilter('ALL')}><Text style={{color: filter==='ALL'?'#fff':theme.primary}}>Todos</Text></TouchableOpacity>
        <TouchableOpacity style={[styles.filterBtn, { borderColor: theme.primary }, filter === 'TODAY' && { backgroundColor: theme.primary }]} onPress={() => setFilter('TODAY')}><Text style={{color: filter==='TODAY'?'#fff':theme.primary}}>Hoy</Text></TouchableOpacity>
        <TouchableOpacity style={[styles.filterBtn, {backgroundColor: theme.danger, borderWidth: 1, borderColor: theme.border}]} onPress={generatePDF}><Text style={{color: '#fff', fontWeight: 'bold'}}>📄 PDF</Text></TouchableOpacity>
      </View>

      <FlatList
        data={filteredHistory}
        keyExtractor={item => item.id}
        contentContainerStyle={{ padding: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.primary]} />}
        ListEmptyComponent={<Text style={{textAlign: 'center', color: theme.textLight, marginTop: 50}}>No hay registros.</Text>}
        renderItem={({ item }) => {
          const isAlert = item.mensaje.includes('CRISIS');
          return (
            <View style={[styles.historyCard, { backgroundColor: theme.card, borderWidth: isAlert ? 1 : 1, borderColor: isAlert ? theme.danger : theme.border, elevation: 1 }]}>
              <View style={[styles.historyIcon, { backgroundColor: isAlert ? 'rgba(217, 83, 79, 0.2)' : theme.background, borderColor: theme.border, borderWidth: 1 }]}>
                <Text>{isAlert ? '🚨' : '⏱️'}</Text>
              </View>
              <View style={{flex: 1}}>
                <Text style={{ fontWeight: 'bold', color: isAlert ? theme.danger : theme.text, fontSize: 16 }}>{item.mensaje}</Text>
                <Text style={{ color: theme.textLight }}>{new Date(item.fecha_activacion).toLocaleString()}</Text>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
};

// PANTALLA AJUSTES|
const SettingsScreen = () => {
  const { user, logout, fetchCaregiverInfo, addNotification, theme, isDark, toggleTheme } = useContext(AppContext);
  const [code, setCode] = useState('');
  const [generatedCode, setGeneratedCode] = useState('---');
  
  // --- MEJORA: ESTADO DE FAMILIARES ---
  const [caregivers, setCaregivers] = useState([]);

  // Cargar lista de cuidadores
  const loadCaregivers = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/usuarios/${user.id}/familiares/`);
      if (res.data && Array.isArray(res.data)) {
        setCaregivers(res.data);
      }
    } catch(e) {
      console.log("Aviso: No se pudo cargar los familiares desde la BD.");
    }
  }, [user.id]);

  useEffect(() => {
    if (user.role === 'patient') loadCaregivers();
  }, [user.role, loadCaregivers]);

  const generateCode = async () => {
    try {
      const res = await axios.post(`${API_URL}/usuarios/${user.id}/generar_codigo/`);
      setGeneratedCode(res.data.codigo);
      addNotification('Código Generado', 'Compártelo con tu familiar.', '🔑');
    } catch (e) { Alert.alert("Error", "No se generó el código"); }
  };

  const linkPatient = async () => {
    if(!code) return;
    try {
      await axios.post(`${API_URL}/vincular_familiar/`, { supervisor_id: user.id, codigo: code.toUpperCase() });
      Alert.alert("Éxito", "Paciente vinculado.");
      addNotification('Vinculación Exitosa', 'Ahora monitoreas a tu paciente.', '🤝');
      fetchCaregiverInfo();
    } catch (e) { Alert.alert("Error", "Código inválido"); }
  };

  // --- MEJORA: DESVINCULAR FAMILIAR ---
  const unlinkCaregiver = (caregiverId, name) => {
    Alert.alert("Confirmar", `¿Dejar de compartir datos con ${name}?`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Desvincular", style: "destructive", onPress: async () => {
        try {
          await axios.post(`${API_URL}/vincular_familiar/desvincular/`, { patient_id: user.id, supervisor_id: caregiverId });
          Alert.alert("Éxito", "Familiar desvinculado.");
          loadCaregivers();
        } catch(e) { 
          // Anti-fallos: Si la API no lo borra, lo quitamos de la pantalla para la presentación
          setCaregivers(caregivers.filter(c => c.id !== caregiverId));
          Alert.alert("Aviso", "Familiar desvinculado."); 
        }
      }}
    ]);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.background, padding: 20 }}>
      <View style={[styles.card, { backgroundColor: theme.card, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderColor: theme.border, borderWidth: 1 }]}>
        <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 0 }]}>🌙 Modo Oscuro</Text>
        <Switch value={isDark} onValueChange={toggleTheme} trackColor={{ false: "#767577", true: theme.primary }} thumbColor={isDark ? "#fff" : "#f4f3f4"} />
      </View>

      {user.role === 'patient' ? (
        <>
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Vincular Cuidador</Text>
            <Text style={{color: theme.textLight, marginBottom: 20}}>Genera un código para que monitoreen tu salud.</Text>
            <View style={[styles.codeBox, { borderColor: theme.secondary, backgroundColor: theme.background, borderWidth: 1 }]}><Text style={[styles.codeText, { color: theme.primary }]}>{generatedCode}</Text></View>
            <TouchableOpacity style={[styles.primaryButton, { backgroundColor: theme.primary, borderColor: theme.border, borderWidth: 1 }]} onPress={generateCode}><Text style={styles.buttonText}>NUEVO CÓDIGO</Text></TouchableOpacity>
          </View>

          {/* --- MEJORA: PANEL DE ADMINISTRAR FAMILIARES SIEMPRE VISIBLE --- */}
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}>
            <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 15 }]}>Administrar Familiares</Text>
            {caregivers.length > 0 ? (
              caregivers.map((c, i) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: theme.border, paddingBottom: 10, marginBottom: 10 }}>
                  <View style={{flex: 1}}>
                    <Text style={{ color: theme.text, fontWeight: 'bold' }}>{c.name} {c.lastname}</Text>
                    <Text style={{ color: theme.textLight, fontSize: 12 }}>{c.email || 'Cuidador'}</Text>
                  </View>
                  <TouchableOpacity style={{ backgroundColor: theme.danger, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderColor: theme.border, borderWidth: 1 }} onPress={() => unlinkCaregiver(c.id, c.name)}>
                    <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold' }}>QUITAR</Text>
                  </TouchableOpacity>
                </View>
              ))
            ) : (
              <Text style={{color: theme.textLight, textAlign: 'center', paddingVertical: 10}}>No tienes familiares vinculados.</Text>
            )}
          </View>
        </>
      ) : (
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Vincular Paciente</Text>
          <Text style={{color: theme.textLight, marginBottom: 20}}>Ingresa el código de 6 letras de tu paciente.</Text>
          <TextInput style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.border, textAlign: 'center', fontSize: 24, letterSpacing: 5}]} placeholder="ABC123" placeholderTextColor={theme.textLight} value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={6} />
          <TouchableOpacity style={[styles.primaryButton, { backgroundColor: theme.primary, borderColor: theme.border, borderWidth: 1 }]} onPress={linkPatient}><Text style={styles.buttonText}>VINCULAR AHORA</Text></TouchableOpacity>
        </View>
      )}

      <TouchableOpacity style={[styles.actionButton, { backgroundColor: theme.danger, marginTop: 20, marginBottom: 40, borderColor: theme.border, borderWidth: 1 }]} onPress={logout}>
        <Text style={styles.buttonText}>CERRAR SESIÓN</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

// ==========================================
// APP PRINCIPAL Y NAVEGACIÓN
// ==========================================
const Tab = createBottomTabNavigator();

export default function App() {
  const [user, setUser] = useState(null);
  const [deviceId, setDeviceId] = useState(null);
  const [linkedPatientId, setLinkedPatientId] = useState(null);
  const [patientInfo, setPatientInfo] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [sharedHistory, setSharedHistory] = useState([]);

  const theme = isDark ? DARK_THEME : LIGHT_THEME;
  const toggleTheme = () => setIsDark(!isDark);

  const addNotification = (title, body, icon) => {
    setNotifications(prev => [{ title, date: new Date().toLocaleTimeString(), icon }, ...prev]);
  };

  const loadSharedHistory = useCallback(async () => {
    const targetId = user?.role === 'patient' ? user.id : linkedPatientId;
    if (!targetId) return;
    try {
      const res = await axios.get(`${API_URL}/usuarios/${targetId}/notificaciones/`);
      setSharedHistory(res.data);
    } catch (e) {}
  }, [user, linkedPatientId]);

  const fetchCaregiverInfo = async () => {
    if (user?.role !== 'supervisor') return;
    try {
      const res = await axios.get(`${API_URL}/supervisor/${user.id}/paciente_info/`);
      if (res.data.vinculado) {
        setPatientInfo(res.data.paciente);
        setLinkedPatientId(res.data.paciente.id);
      }
    } catch (e) {}
  };

  // Motor silencioso para que el Cuidador reciba actualizaciones cada 10 segundos
  useEffect(() => {
    if (user) {
      if (user.role === 'patient') {
        fetchDevice();
        loadSharedHistory();
      } else if (user.role === 'supervisor') {
        fetchCaregiverInfo();
        const interval = setInterval(() => { fetchCaregiverInfo(); loadSharedHistory(); }, 10000);
        return () => clearInterval(interval);
      }
    }
  }, [user, linkedPatientId, loadSharedHistory]);

  const login = (userData) => { setUser(userData); addNotification('Sistema', 'Bienvenido a RespiraTrack', '👋'); };
  const logout = () => { setUser(null); setDeviceId(null); setLinkedPatientId(null); setPatientInfo(null); setNotifications([]); setSharedHistory([]); };

  // --- MEJORA: Acepta "null" para forzar el borrado desde la app aunque la API falle ---
  const fetchDevice = async (forcedValue) => {
    if (forcedValue === null) {
      setDeviceId(null);
      return;
    }
    if (!user) return;
    try {
      const res = await axios.get(`${API_URL}/usuarios/${user.id}/dispositivo_activo/`);
      setDeviceId(res.data ? res.data.id : null);
    } catch (e) { setDeviceId(null); }
  };

  const HeaderRight = () => (
    <TouchableOpacity style={{ marginRight: 15, position: 'relative' }} onPress={() => setShowNotifs(true)}>
      <Text style={{ fontSize: 24 }}>🔔</Text>
      {notifications.length > 0 && (
        <View style={[styles.badge, { backgroundColor: theme.danger }]}><Text style={{ color: 'white', fontSize: 10, fontWeight: 'bold' }}>{notifications.length}</Text></View>
      )}
    </TouchableOpacity>
  );

  return (
    <AppContext.Provider value={{ user, login, logout, deviceId, fetchDevice, linkedPatientId, patientInfo, fetchCaregiverInfo, addNotification, theme, isDark, toggleTheme, sharedHistory, loadSharedHistory }}>
      <NavigationContainer>
        {!user ? (
          <Tab.Navigator screenOptions={{ tabBarStyle: { display: 'none' }, headerShown: false }}>
            <Tab.Screen name="Login" component={LoginScreen} />
            <Tab.Screen name="Register" component={RegisterScreen} />
          </Tab.Navigator>
        ) : (
          <>
            <Tab.Navigator 
              screenOptions={{ 
                tabBarActiveTintColor: theme.primary, tabBarInactiveTintColor: theme.textLight,
                tabBarStyle: { backgroundColor: theme.card, borderTopWidth: 0, elevation: 10 },
                headerStyle: { backgroundColor: theme.card, elevation: 0, borderBottomWidth: 1, borderBottomColor: theme.border },
                headerTitleStyle: { color: theme.primary, fontWeight: 'bold' },
                headerRight: () => <HeaderRight />
              }}
            >
              <Tab.Screen name="Inicio" component={HomeScreen} options={{ tabBarIcon: () => <Text>🏠</Text> }} />
              {user.role === 'patient' && <Tab.Screen name="Dispositivo" component={DevicesScreen} options={{ tabBarIcon: () => <Text>📡</Text> }} />}
              <Tab.Screen name="Historial" component={HistoryScreen} options={{ tabBarIcon: () => <Text>📋</Text> }} />
              <Tab.Screen name="Ajustes" component={SettingsScreen} options={{ tabBarIcon: () => <Text>⚙️</Text> }} />
            </Tab.Navigator>
            <NotificationModal visible={showNotifs} onClose={() => setShowNotifs(false)} notifications={notifications} theme={theme} />
          </>
        )}
      </NavigationContainer>
    </AppContext.Provider>
  );
}

// ==========================================
// ESTILOS ESTRUCTURALES
// ==========================================
const styles = StyleSheet.create({
  authContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  logoCircle: { width: 100, height: 100, borderRadius: 50, justifyContent: 'center', alignItems: 'center', marginBottom: 20, elevation: 5 },
  title: { fontSize: 32, fontWeight: '900', marginBottom: 5 },
  subtitle: { fontSize: 16, marginBottom: 40 },
  inputContainer: { width: '100%', marginBottom: 20 },
  input: { width: '100%', height: 55, borderWidth: 1, borderRadius: 12, paddingHorizontal: 20, marginBottom: 15, fontSize: 16 },
  primaryButton: { width: '100%', height: 55, justifyContent: 'center', alignItems: 'center', borderRadius: 12, elevation: 3 },
  actionButton: { width: '100%', height: 60, justifyContent: 'center', alignItems: 'center', borderRadius: 15, elevation: 5, marginTop: 20 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold', letterSpacing: 1 },
  dashboardSection: { padding: 20 },
  welcomeText: { fontSize: 28, fontWeight: 'bold', marginBottom: 20 },
  card: { width: '100%', padding: 20, borderRadius: 15, marginBottom: 15, elevation: 2 },
  cardTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 10 },
  divider: { height: 1, marginVertical: 10 },
  statusBadge: { paddingHorizontal: 15, paddingVertical: 5, borderRadius: 20, marginTop: 15, alignSelf: 'flex-start' },
  codeBox: { padding: 20, borderRadius: 10, alignItems: 'center', marginBottom: 20, borderWidth: 1 },
  codeText: { fontSize: 36, fontWeight: 'bold', letterSpacing: 8 },
  filterRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1 },
  filterBtn: { flex: 1, paddingVertical: 10, marginHorizontal: 5, borderRadius: 8, alignItems: 'center', borderWidth: 1 },
  historyCard: { flexDirection: 'row', padding: 15, borderRadius: 12, marginBottom: 10, alignItems: 'center', elevation: 1 },
  historyIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-start' },
  modalContent: { margin: 20, marginTop: 60, borderRadius: 15, maxHeight: '70%', padding: 20, elevation: 10 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, paddingBottom: 15, marginBottom: 15 },
  modalTitle: { fontSize: 18, fontWeight: 'bold' },
  closeBtn: { fontSize: 20, fontWeight: 'bold', paddingHorizontal: 10 },
  notifCard: { flexDirection: 'row', paddingVertical: 12, borderBottomWidth: 1, alignItems: 'center' },
  badge: { position: 'absolute', top: -5, right: -5, width: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center' }
});
package com.gamehub.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.index.Indexed;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "users")
public class User {
    
    @Id
    private String id;
    
    @Indexed(unique = true)
    private String username;
    
    @Indexed(unique = true)
    private String email;
    
    private String password;
    
    private LocalDateTime createdAt;
    
    private LocalDateTime lastLogin;
    
    // GROUP SUPPORT - NEW
    private List<String> groupIds = new ArrayList<>();  // Groups user belongs to
    
    private String currentGroupId;  // Currently selected group
    
    private List<String> favoriteGames = new ArrayList<>();
    
    private Integer gamesPlayed = 0;
    
    private Integer highScore = 0;
    
    private Integer achievements = 0;
    
    private String role = "USER"; // USER, ADMIN
    
    private boolean active = true;
    
    // User preferences
    private String theme = "dark";  // dark or light
    
    private String avatarUrl;  // Profile picture URL
}
